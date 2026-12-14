import { Router } from 'express';
import { USER_ROLES } from '@lpf/shared';
import { requireAuth, requireRole } from '../../middleware/auth.middleware';
import { academicsController } from './academics.controller';

export const academicsModuleRouter = Router();

academicsModuleRouter.use(requireAuth, requireRole([USER_ROLES.ADMIN]));

// Categories
academicsModuleRouter.get('/academic-categories', academicsController.listCategories);
academicsModuleRouter.post('/academic-categories', academicsController.createCategory);
academicsModuleRouter.put('/academic-categories/:id', academicsController.updateCategory);
academicsModuleRouter.patch('/academic-categories/:id/status', academicsController.setCategoryStatus);

// Levels
academicsModuleRouter.get('/academic-levels', academicsController.listLevels);
academicsModuleRouter.post('/academic-levels', academicsController.createLevel);
academicsModuleRouter.put('/academic-levels/:id', academicsController.updateLevel);
academicsModuleRouter.patch('/academic-levels/:id/status', academicsController.setLevelStatus);

// Enrollments
academicsModuleRouter.get('/enrollments', academicsController.listEnrollments);
academicsModuleRouter.post('/enrollments/enrol', academicsController.enrolStudent);
academicsModuleRouter.post('/enrollments/withdraw', academicsController.withdrawStudent);

// Academic Calendar
academicsModuleRouter.get('/academic-calendar', academicsController.getCalendar);
academicsModuleRouter.post('/academic-years', academicsController.createAcademicYear);
academicsModuleRouter.patch('/academic-years/:id/active', academicsController.activateAcademicYear);
academicsModuleRouter.post('/academic-years/:id/terms', academicsController.createTermForYear);
academicsModuleRouter.patch('/academic-terms/:id/active', academicsController.activateAcademicTerm);

// Classes & Cohorts
academicsModuleRouter.get('/classes', academicsController.listClasses);
academicsModuleRouter.post('/classes', academicsController.createClass);
academicsModuleRouter.put('/classes/:id', academicsController.updateClass);
academicsModuleRouter.delete('/classes/:id', academicsController.deleteClass);
academicsModuleRouter.post('/classes/:id/terms', academicsController.createClassTerm);
academicsModuleRouter.patch('/classes/:id/terms/:termId', academicsController.updateClassTerm);
academicsModuleRouter.post('/classes/:id/enrol', academicsController.enrolStudentInClass);
academicsModuleRouter.delete(
  ['/classes/:id/unmap/:studentId', '/classes/:id/enrol/:studentId'],
  academicsController.unmapStudentFromClass
);

// Subjects & Class-Subject-Teacher Mappings
academicsModuleRouter.get('/subjects', academicsController.listSubjects);
academicsModuleRouter.post('/subjects', academicsController.createSubject);
academicsModuleRouter.patch('/subjects/:id', academicsController.updateSubject);
academicsModuleRouter.patch('/subjects/:id/status', academicsController.setSubjectStatus);
academicsModuleRouter.get('/subjects/:id/enrollments', academicsController.getSubjectEnrollments);
academicsModuleRouter.post('/subjects/:id/assign-teacher', academicsController.assignTeacherToSubject);
academicsModuleRouter.post('/classes/:id/subjects', academicsController.addSubjectToClass);
academicsModuleRouter.put(
  '/classes/:id/subjects/:subjectId/teacher',
  academicsController.updateClassSubjectTeacher
);
academicsModuleRouter.delete(
  '/classes/:id/subjects/:subjectId',
  academicsController.removeSubjectFromClass
);
