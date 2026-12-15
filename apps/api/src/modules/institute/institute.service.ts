import { BadRequestError } from '../../core/AppError';
import { clearInstituteCache } from '../../lib/cache';
import {
  InstituteRepository,
  InstituteUpdateInput,
  instituteRepository,
} from './institute.repository';

/**
 * Business Logic Layer for Institutional Profile & Letterhead Configuration.
 */
export class InstituteService {
  constructor(private readonly repository: InstituteRepository) {}

  async getProfile() {
    const { institute: instRow, academicYears } =
      await this.repository.fetchProfileAndAcademicYears();

    const institute = instRow || {
      id: 'inst_lpf_01',
      name: 'LPF Academy of Higher Education',
      logo_url: 'https://lpf.lk/logo.png',
      primary_color: '#7655C9',
      address: 'No. 45, Station Road, Colombo 03, Western Province, Sri Lanka',
      telephone: '+94 11 258 9632',
      hotline: '+94 77 123 4567',
      email: 'admin@lpf.edu.lk',
      website: 'https://lpf.lk',
      registration_number: 'W/GA/2021/489',
      signatory_name: 'Dr. K. Liyanage',
      signatory_title: 'Director of Academic Affairs & Examinations',
      motto: 'Inspiring Academic Excellence, Fostering Global Competence',
      active_academic_year_id: 'ay_2026',
      active_year_name: 'Academic Year 2026',
    };

    return {
      institute: {
        id: institute.id,
        name: institute.name,
        logoUrl: institute.logo_url,
        primaryColor: institute.primary_color || '#7655C9',
        address: institute.address,
        telephone: institute.telephone,
        hotline: institute.hotline,
        email: institute.email,
        website: institute.website,
        registrationNumber: institute.registration_number,
        signatoryName: institute.signatory_name,
        signatoryTitle: institute.signatory_title,
        motto: institute.motto,
        activeAcademicYearId: institute.active_academic_year_id,
        activeYearName: institute.active_year_name,
        updatedAt: institute.updated_at,
      },
      academicYears: (academicYears as Array<{ id: string; year_name: string; is_active: boolean }>).map((y) => ({
        id: y.id,
        yearName: y.year_name,
        isActive: y.is_active,
      })),
    };
  }

  async updateProfile(rawBody: Record<string, unknown>, actorUserId: string) {
    const {
      name,
      logoUrl,
      primaryColor,
      address,
      telephone,
      hotline,
      email,
      website,
      registrationNumber,
      signatoryName,
      signatoryTitle,
      motto,
      activeAcademicYearId,
    } = rawBody;

    if (!name || typeof name !== 'string' || !name.trim()) {
      throw new BadRequestError('Institute Name is required.', 'VALIDATION_ERROR');
    }

    const normalized: InstituteUpdateInput = {
      name: name.trim(),
      logoUrl: logoUrl ? String(logoUrl).trim() : null,
      primaryColor: primaryColor ? String(primaryColor).trim() : '#7655C9',
      address: address ? String(address).trim() : null,
      telephone: telephone ? String(telephone).trim() : null,
      hotline: hotline ? String(hotline).trim() : null,
      email: email ? String(email).trim().toLowerCase() : null,
      website: website ? String(website).trim() : null,
      registrationNumber: registrationNumber ? String(registrationNumber).trim() : null,
      signatoryName: signatoryName ? String(signatoryName).trim() : null,
      signatoryTitle: signatoryTitle ? String(signatoryTitle).trim() : null,
      motto: motto ? String(motto).trim() : null,
      activeAcademicYearId: activeAcademicYearId ? String(activeAcademicYearId).trim() : null,
    };

    await this.repository.upsertProfileWithAudit(normalized, actorUserId);
    clearInstituteCache();

    return {
      message: 'Institute Profile and Letterhead details updated successfully across all portals.',
      data: {
        name,
        logoUrl,
        primaryColor,
        address,
        telephone,
        hotline,
        email,
        website,
        registrationNumber,
        signatoryName,
        signatoryTitle,
        motto,
        activeAcademicYearId,
      },
    };
  }
}

export const instituteService = new InstituteService(instituteRepository);
