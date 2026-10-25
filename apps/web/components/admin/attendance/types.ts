export interface AcademicClass {
  id: string;
  name: string;
  level_name: string;
  student_count: number;
  average_percentage: number;
  eligible_count: number;
  at_risk_count: number;
  present_today_count: number;
}

export interface StudentAttendance {
  student_id: string;
  first_name: string;
  last_name: string;
  email: string;
  admissionNo: string;
  rfid_card_uid: string;
  total_days: number;
  attended_days: number;
  percentage: number;
  eligibility: 'ELIGIBLE' | 'AT_RISK';
  today_status: 'PRESENT' | 'ABSENT';
  todayCheckInTime?: string | null;
}

export interface AttendanceRecord {
  id: string;
  date: string;
  dayOfWeek: string;
  status: 'PRESENT' | 'ABSENT';
  source: string;
  time: string;
  remarks: string;
}

export interface AcademicTerm {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
}
