export interface AcademicClass {
  id: string;
  name: string;
  level_name: string;
  student_count: number;
  average_percentage: number | null;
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
  eligible_days?: number;
  present_days?: number;
  late_days?: number;
  absent_days?: number;
  excused_days?: number;
  attended_days: number;
  percentage: number | null;
  displayPercentage?: string;
  eligibility: 'ELIGIBLE' | 'AT_RISK' | 'NO_DATA';
  today_status: 'PRESENT' | 'ABSENT' | 'EXCUSED' | 'LATE' | null;
  todayCheckInTime?: string | null;
}

export interface AttendanceRecord {
  id: string;
  date: string;
  dayOfWeek: string;
  status: 'PRESENT' | 'ABSENT' | 'EXCUSED' | 'LATE';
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
