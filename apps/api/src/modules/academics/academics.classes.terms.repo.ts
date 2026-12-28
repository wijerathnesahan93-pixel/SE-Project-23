import { ConflictError } from '../../core/AppError';
import { query, withTransaction } from '../../db/index';

export async function getActiveAcademicYearIdQuery(): Promise<string | null> {
  const yrRes = await query(
    `SELECT id FROM academic_years WHERE is_active = true ORDER BY created_at DESC LIMIT 1`
  );
  return yrRes.rows[0]?.id || null;
}

export async function createClassTermQuery(params: {
  termId: string;
  yearId: string;
  classId: string;
  termName: string;
  startDate: string;
  endDate: string;
  cycleCode: string;
  dateNote: string;
  termStatus: string;
  isCurrent: boolean;
}) {
  await withTransaction(async (client) => {
    // Terms are institutional (academic_group_id IS NULL) within the academic year.
    const existingByName = await client.query(
      `SELECT id FROM academic_terms
       WHERE academic_year_id = $1 AND academic_group_id IS NULL AND LOWER(TRIM(name)) = LOWER(TRIM($2))
       LIMIT 1`,
      [params.yearId, params.termName]
    );

    if (existingByName.rows.length > 0) {
      const existingId = existingByName.rows[0].id;
      if (params.isCurrent) {
        await client.query(
          `UPDATE academic_terms SET is_current_session = FALSE WHERE academic_year_id = $1`,
          [params.yearId]
        );
      }
      await client.query(
        `UPDATE academic_terms
         SET start_date = $1, end_date = $2, cycle_code = COALESCE($3, cycle_code),
             date_note = COALESCE($4, date_note), status = $5,
             is_current_session = CASE WHEN $6 THEN TRUE ELSE is_current_session END
         WHERE id = $7`,
        [
          params.startDate,
          params.endDate,
          params.cycleCode,
          params.dateNote,
          params.termStatus,
          params.isCurrent,
          existingId,
        ]
      );
      return;
    }

    const overlap = await client.query(
      `SELECT name FROM academic_terms
       WHERE academic_year_id = $1 AND academic_group_id IS NULL
         AND (
           (start_date <= $2 AND end_date >= $2)
           OR (start_date <= $3 AND end_date >= $3)
           OR (start_date >= $2 AND end_date <= $3)
         )
       LIMIT 1`,
      [params.yearId, params.startDate, params.endDate]
    );
    if (overlap.rows.length > 0) {
      throw new ConflictError(
        `Term dates overlap with existing institutional term: '${overlap.rows[0].name}'.`,
        'TERM_DATE_OVERLAP'
      );
    }

    const hasExistingCurrent = await client.query(
      `SELECT id FROM academic_terms WHERE academic_year_id = $1 AND is_current_session = TRUE LIMIT 1`,
      [params.yearId]
    );
    const shouldBeCurrent =
      params.isCurrent ||
      (hasExistingCurrent.rows.length === 0 && params.termStatus === 'in-progress');

    if (shouldBeCurrent) {
      await client.query(
        `UPDATE academic_terms SET is_current_session = FALSE WHERE academic_year_id = $1`,
        [params.yearId]
      );
    }

    await client.query(
      `INSERT INTO academic_terms (id, academic_year_id, academic_group_id, name, start_date, end_date, cycle_code, date_note, status, is_current_session)
       VALUES ($1, $2, NULL, $3, $4, $5, $6, $7, $8, $9)`,
      [
        params.termId,
        params.yearId,
        params.termName,
        params.startDate,
        params.endDate,
        params.cycleCode,
        params.dateNote,
        params.termStatus,
        shouldBeCurrent,
      ]
    );
  });
}

export async function updateClassTermQuery(params: {
  classId: string;
  termId: string;
  termName: string | null;
  cycleCode: string | null;
  dateNote: string | null;
  termStatus: string;
  isCurrent: boolean;
}): Promise<boolean> {
  return withTransaction(async (client) => {
    const existingTerm = await client.query(
      `SELECT id, academic_year_id FROM academic_terms
       WHERE id = $1 AND (academic_group_id IS NULL OR academic_group_id = $2)
       FOR UPDATE`,
      [params.termId, params.classId]
    );
    if (existingTerm.rowCount === 0) {
      return false;
    }

    const yearId = existingTerm.rows[0].academic_year_id;
    if (params.isCurrent) {
      await client.query(
        `UPDATE academic_terms SET is_current_session = FALSE WHERE academic_year_id = $1 AND id <> $2`,
        [yearId, params.termId]
      );
    }

    await client.query(
      `UPDATE academic_terms
       SET name = COALESCE($1, name),
           cycle_code = COALESCE($2, cycle_code),
           date_note = COALESCE($3, date_note),
           status = $4,
           is_current_session = $5
       WHERE id = $6`,
      [
        params.termName,
        params.cycleCode,
        params.dateNote,
        params.termStatus,
        params.isCurrent,
        params.termId,
      ]
    );
    return true;
  });
}
