import crypto from 'node:crypto';
import { query, withTransaction } from '../../db/index';

export interface InstituteUpdateInput {
  name: string;
  logoUrl: string | null;
  primaryColor: string;
  address: string | null;
  telephone: string | null;
  hotline: string | null;
  email: string | null;
  website: string | null;
  registrationNumber: string | null;
  signatoryName: string | null;
  signatoryTitle: string | null;
  motto: string | null;
  activeAcademicYearId: string | null;
}

export class InstituteRepository {
  async fetchProfileAndAcademicYears() {
    const [instRes, yearsRes] = await Promise.all([
      query(`
        SELECT 
          i.id, i.name, i.logo_url, i.primary_color, i.address, i.telephone,
          i.hotline, i.email, i.website, i.registration_number,
          i.signatory_name, i.signatory_title, i.motto,
          i.active_academic_year_id, i.updated_at,
          ay.year_name as active_year_name
        FROM institute_settings i
        LEFT JOIN academic_years ay ON ay.id = i.active_academic_year_id
        LIMIT 1;
      `),
      query(`
        SELECT id, year_name, is_active 
        FROM academic_years 
        ORDER BY created_at DESC;
      `),
    ]);

    return {
      institute: instRes.rows[0] || null,
      academicYears: yearsRes.rows,
    };
  }

  async upsertProfileWithAudit(
    input: InstituteUpdateInput,
    actorUserId: string
  ): Promise<void> {
    await withTransaction(async (client) => {
      const checkRes = await client.query(`SELECT id FROM institute_settings LIMIT 1;`);
      const instId = checkRes.rows[0]?.id || 'inst_lpf_01';

      await client.query(
        `INSERT INTO institute_settings (
           id, name, logo_url, primary_color, address, telephone, hotline, email, website,
           registration_number, signatory_name, signatory_title, motto, active_academic_year_id, updated_at
         ) VALUES ($14, $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, CURRENT_TIMESTAMP)
         ON CONFLICT (id) DO UPDATE SET
           name = EXCLUDED.name,
           logo_url = EXCLUDED.logo_url,
           primary_color = EXCLUDED.primary_color,
           address = EXCLUDED.address,
           telephone = EXCLUDED.telephone,
           hotline = EXCLUDED.hotline,
           email = EXCLUDED.email,
           website = EXCLUDED.website,
           registration_number = EXCLUDED.registration_number,
           signatory_name = EXCLUDED.signatory_name,
           signatory_title = EXCLUDED.signatory_title,
           motto = EXCLUDED.motto,
           active_academic_year_id = EXCLUDED.active_academic_year_id,
           updated_at = CURRENT_TIMESTAMP;`,
        [
          input.name,
          input.logoUrl,
          input.primaryColor,
          input.address,
          input.telephone,
          input.hotline,
          input.email,
          input.website,
          input.registrationNumber,
          input.signatoryName,
          input.signatoryTitle,
          input.motto,
          input.activeAcademicYearId,
          instId,
        ]
      );

      if (input.activeAcademicYearId) {
        const yearCheck = await client.query(
          `SELECT id FROM academic_years WHERE id = $1 LIMIT 1;`,
          [input.activeAcademicYearId]
        );
        if (yearCheck.rows.length > 0) {
          await client.query(`UPDATE academic_years SET is_active = (id = $1);`, [
            input.activeAcademicYearId,
          ]);
        }
      }

      await client.query(
        `INSERT INTO audit_logs (id, user_id, action, entity, entity_id, details)
         VALUES ($1, $2, 'INSTITUTE_PROFILE_UPDATED', 'institute_settings', $3, $4);`,
        [
          `aud_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`,
          actorUserId,
          instId,
          JSON.stringify({
            name: input.name,
            email: input.email,
            registrationNumber: input.registrationNumber,
            activeAcademicYearId: input.activeAcademicYearId,
          }),
        ]
      );
    });
  }
}

export const instituteRepository = new InstituteRepository();
