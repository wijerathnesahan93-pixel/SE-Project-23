export type UserRoleType = 'STUDENT' | 'TEACHER' | 'PARENT' | 'ADMIN';

export type UserStatusType = 'ACTIVE' | 'INACTIVE';

export interface UserAccount {
  id: string;
  userCode: string; // e.g. LPF-ST-0284, LPF-T-0104, LPF-P-0310, LPF-ADM-0001
  firstName: string;
  lastName: string;
  email: string;
  role: UserRoleType;
  allocationPrimary: string; // e.g. "Year 10-A (Cambridge IGCSE)", "Combined Mathematics", "Linked to: Kavindi Perera", "Full System Governance"
  allocationSecondary?: string; // e.g. "RFID UID: 8849-2041-A", "Assigned: 2026 Combined, Revision", "Single Child Relationship", "Primary Super Admin"
  specializationSubjectId?: string | null;
  specializationName?: string | null;
  specializationCode?: string | null;
  status: UserStatusType;
  rfidUid?: string;
  createdAt?: string;
}

export interface UserStats {
  studentsActive: number;
  teachersActive: number;
  parentsActive: number;
  adminsActive: number;
}
