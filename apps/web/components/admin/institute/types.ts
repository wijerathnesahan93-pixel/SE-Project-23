export interface InstituteProfile {
  id: string;
  name: string;
  logoUrl: string;
  primaryColor?: string;
  address: string;
  telephone: string;
  hotline: string;
  email: string;
  website: string;
  registrationNumber: string;
  signatoryName: string;
  signatoryTitle: string;
  motto: string;
  activeAcademicYearId: string;
  activeYearName?: string;
  updatedAt?: string;
}

export interface AcademicYearOption {
  id: string;
  yearName: string;
  isActive: boolean;
}
