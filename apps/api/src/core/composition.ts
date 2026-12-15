import {
  AttendanceService,
} from '../modules/attendance/attendance.service';
import { attendanceRepository } from '../modules/attendance/attendance.repository';
import { notificationsService } from '../modules/notifications/notifications.service';
import { ParentService } from '../modules/parent/parent.service';
import { parentRepository } from '../modules/parent/parent.repository';
import { StudentAnalyticsService } from '../modules/student-analytics/studentAnalytics.service';
import { studentAnalyticsRepository } from '../modules/student-analytics/studentAnalytics.repository';
import { StudentAssignmentsService } from '../modules/student-assignments/studentAssignments.service';
import { studentAssignmentsRepository } from '../modules/student-assignments/studentAssignments.repository';
import { TeacherAssignmentsService } from '../modules/teacher-assignments/teacherAssignments.service';
import { teacherAssignmentsRepository } from '../modules/teacher-assignments/teacherAssignments.repository';
import { TeacherMarksService } from '../modules/teacher-marks/teacherMarks.service';
import { teacherMarksRepository } from '../modules/teacher-marks/teacherMarks.repository';
import { TeacherMaterialsService } from '../modules/teacher-materials/teacherMaterials.service';
import { teacherMaterialsRepository } from '../modules/teacher-materials/teacherMaterials.repository';

/**
 * Centralized Composition Root wiring cross-module port dependencies
 * so individual module services depend solely on core port interfaces.
 */
export const studentAnalyticsService = new StudentAnalyticsService(
  studentAnalyticsRepository,
  notificationsService
);

export const attendanceService = new AttendanceService(
  attendanceRepository,
  notificationsService
);

export const studentAssignmentsService = new StudentAssignmentsService(
  studentAssignmentsRepository,
  notificationsService
);

export const teacherAssignmentsService = new TeacherAssignmentsService(
  teacherAssignmentsRepository,
  notificationsService
);

export const parentService = new ParentService(
  parentRepository,
  studentAnalyticsService
);

export const teacherMarksService = new TeacherMarksService(
  teacherMarksRepository,
  notificationsService
);

export const teacherMaterialsService = new TeacherMaterialsService(
  teacherMaterialsRepository
);
