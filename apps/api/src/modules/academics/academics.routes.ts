import { Router } from 'express';
import { USER_ROLES } from '@lpf/shared';
import { requireAuth, requireRole } from '../../middleware/auth.middleware';
import { validateRequest } from '../../middleware/validate.middleware';
import { idParamSchema, optionalEmptyBodySchema } from '../../core/validationSchemas';
import { academicsController } from './academics.controller';
import {
  addSubjectToClassBodySchema,
  assessmentComponentInputSchema,
  assignTeacherToSubjectBodySchema,
  classStudentParamSchema,
  classSubjectParamSchema,
  classTermParamSchema,
  createAcademicYearBodySchema,
  createCategoryBodySchema,
  createClassBodySchema,
  createClassTermBodySchema,
  createExamEntryBodySchema,
  createExaminationSeriesSchema,
  createLevelBodySchema,
  createSubjectBodySchema,
  createSyllabusOptionSchema,
  createTermForYearBodySchema,
  enrolStudentInClassBodySchema,
  enrollmentBodySchema,
  promoteStudentsBodySchema,
  releaseCambridgeResultsBodySchema,
  toggleStatusBodySchema,
  updateCategoryBodySchema,
  updateClassBodySchema,
  updateClassStudentsSubjectsBodySchema,
  updateClassSubjectStudentsBodySchema,
  updateClassSubjectTeacherBodySchema,
  updateClassSubjectWeightsBodySchema,
  updateClassTermBodySchema,
  updateGradingSchemeBoundariesSchema,
  updateLevelBodySchema,
  updateSubjectBodySchema,
  upsertThresholdsBodySchema,
} from './academics.schema';

export const academicsModuleRouter = Router();

academicsModuleRouter.use(requireAuth, requireRole([USER_ROLES.ADMIN]));

// Categories
academicsModuleRouter.get('/academic-categories', academicsController.listCategories);
academicsModuleRouter.post('/academic-categories', validateRequest(createCategoryBodySchema), academicsController.createCategory);
academicsModuleRouter.put(
  '/academic-categories/:id',
  validateRequest(idParamSchema, 'params'),
  validateRequest(updateCategoryBodySchema),
  academicsController.updateCategory
);
academicsModuleRouter.patch(
  '/academic-categories/:id/status',
  validateRequest(idParamSchema, 'params'),
  validateRequest(toggleStatusBodySchema),
  academicsController.setCategoryStatus
);

// Levels
academicsModuleRouter.get('/academic-levels', academicsController.listLevels);
academicsModuleRouter.post('/academic-levels', validateRequest(createLevelBodySchema), academicsController.createLevel);
academicsModuleRouter.put(
  '/academic-levels/:id',
  validateRequest(idParamSchema, 'params'),
  validateRequest(updateLevelBodySchema),
  academicsController.updateLevel
);
academicsModuleRouter.patch(
  '/academic-levels/:id/status',
  validateRequest(idParamSchema, 'params'),
  validateRequest(toggleStatusBodySchema),
  academicsController.setLevelStatus
);

// Enrollments
academicsModuleRouter.get('/enrollments', academicsController.listEnrollments);
academicsModuleRouter.post('/enrollments/enrol', validateRequest(enrollmentBodySchema), academicsController.enrolStudent);
academicsModuleRouter.post('/enrollments/withdraw', validateRequest(enrollmentBodySchema), academicsController.withdrawStudent);

// Academic Calendar
academicsModuleRouter.get('/academic-calendar', academicsController.getCalendar);
academicsModuleRouter.post('/academic-years', validateRequest(createAcademicYearBodySchema), academicsController.createAcademicYear);
academicsModuleRouter.patch(
  '/academic-years/:id/active',
  validateRequest(idParamSchema, 'params'),
  validateRequest(optionalEmptyBodySchema),
  academicsController.activateAcademicYear
);
academicsModuleRouter.delete(
  '/academic-years/:id',
  validateRequest(idParamSchema, 'params'),
  academicsController.deleteAcademicYear
);
academicsModuleRouter.post(
  '/academic-years/:id/terms',
  validateRequest(idParamSchema, 'params'),
  validateRequest(createTermForYearBodySchema),
  academicsController.createTermForYear
);
academicsModuleRouter.patch(
  '/academic-terms/:id/active',
  validateRequest(idParamSchema, 'params'),
  validateRequest(optionalEmptyBodySchema),
  academicsController.activateAcademicTerm
);
academicsModuleRouter.delete(
  '/academic-terms/:id',
  validateRequest(idParamSchema, 'params'),
  academicsController.deleteAcademicTerm
);

// Classes & Cohorts
academicsModuleRouter.get('/classes', academicsController.listClasses);
academicsModuleRouter.post('/classes', validateRequest(createClassBodySchema), academicsController.createClass);
academicsModuleRouter.put(
  '/classes/:id',
  validateRequest(idParamSchema, 'params'),
  validateRequest(updateClassBodySchema),
  academicsController.updateClass
);
academicsModuleRouter.delete(
  '/classes/:id',
  validateRequest(idParamSchema, 'params'),
  academicsController.deleteClass
);
academicsModuleRouter.post(
  '/classes/:id/terms',
  validateRequest(idParamSchema, 'params'),
  validateRequest(createClassTermBodySchema),
  academicsController.createClassTerm
);
academicsModuleRouter.patch(
  '/classes/:id/terms/:termId',
  validateRequest(classTermParamSchema, 'params'),
  validateRequest(updateClassTermBodySchema),
  academicsController.updateClassTerm
);
academicsModuleRouter.post(
  '/classes/:id/enrol',
  validateRequest(idParamSchema, 'params'),
  validateRequest(enrolStudentInClassBodySchema),
  academicsController.enrolStudentInClass
);
academicsModuleRouter.delete(
  ['/classes/:id/unmap/:studentId', '/classes/:id/enrol/:studentId'],
  validateRequest(classStudentParamSchema, 'params'),
  academicsController.unmapStudentFromClass
);

// Subjects & Class-Subject-Teacher Mappings
academicsModuleRouter.get('/subjects', academicsController.listSubjects);
academicsModuleRouter.post('/subjects', validateRequest(createSubjectBodySchema), academicsController.createSubject);
academicsModuleRouter.patch(
  '/subjects/:id',
  validateRequest(idParamSchema, 'params'),
  validateRequest(updateSubjectBodySchema),
  academicsController.updateSubject
);
academicsModuleRouter.patch(
  '/subjects/:id/status',
  validateRequest(idParamSchema, 'params'),
  validateRequest(toggleStatusBodySchema),
  academicsController.setSubjectStatus
);
academicsModuleRouter.get(
  '/subjects/:id/enrollments',
  validateRequest(idParamSchema, 'params'),
  academicsController.getSubjectEnrollments
);
academicsModuleRouter.post(
  '/subjects/:id/assign-teacher',
  validateRequest(idParamSchema, 'params'),
  validateRequest(assignTeacherToSubjectBodySchema),
  academicsController.assignTeacherToSubject
);
academicsModuleRouter.post(
  '/classes/:id/subjects',
  validateRequest(idParamSchema, 'params'),
  validateRequest(addSubjectToClassBodySchema),
  academicsController.addSubjectToClass
);
academicsModuleRouter.put(
  '/classes/:id/subjects/:subjectId/teacher',
  validateRequest(classSubjectParamSchema, 'params'),
  validateRequest(updateClassSubjectTeacherBodySchema),
  academicsController.updateClassSubjectTeacher
);
academicsModuleRouter.patch(
  '/classes/:id/subjects/:subjectId/weights',
  validateRequest(classSubjectParamSchema, 'params'),
  validateRequest(updateClassSubjectWeightsBodySchema),
  academicsController.updateClassSubjectWeights
);
academicsModuleRouter.put(
  '/classes/:id/subjects/:subjectId/students',
  validateRequest(classSubjectParamSchema, 'params'),
  validateRequest(updateClassSubjectStudentsBodySchema),
  academicsController.updateClassSubjectStudents
);
academicsModuleRouter.put(
  '/classes/:id/students/subjects',
  validateRequest(idParamSchema, 'params'),
  validateRequest(updateClassStudentsSubjectsBodySchema),
  academicsController.updateClassStudentsSubjects
);
academicsModuleRouter.delete(
  '/classes/:id/subjects/:subjectId',
  validateRequest(classSubjectParamSchema, 'params'),
  academicsController.removeSubjectFromClass
);

// Cambridge Grading Schemes, Syllabus Options, Examination Series, Thresholds & Release
academicsModuleRouter.get('/cambridge/grading-schemes', academicsController.listGradingSchemes);
academicsModuleRouter.put(
  '/cambridge/grading-schemes/:id/boundaries',
  validateRequest(idParamSchema, 'params'),
  validateRequest(updateGradingSchemeBoundariesSchema),
  academicsController.updateGradingSchemeBoundaries
);
academicsModuleRouter.get('/cambridge/syllabus-options', academicsController.listSyllabusOptions);
academicsModuleRouter.post(
  '/cambridge/syllabus-options',
  validateRequest(createSyllabusOptionSchema),
  academicsController.createSyllabusOption
);
academicsModuleRouter.post(
  '/cambridge/syllabus-options/:id/components',
  validateRequest(idParamSchema, 'params'),
  validateRequest(assessmentComponentInputSchema),
  academicsController.addSyllabusComponent
);
academicsModuleRouter.get('/cambridge/series', academicsController.listExaminationSeries);
academicsModuleRouter.post(
  '/cambridge/series',
  validateRequest(createExaminationSeriesSchema),
  academicsController.createExaminationSeries
);
academicsModuleRouter.get('/cambridge/thresholds', academicsController.getGradeThresholds);
academicsModuleRouter.put(
  '/cambridge/thresholds',
  validateRequest(upsertThresholdsBodySchema),
  academicsController.saveGradeThresholds
);
academicsModuleRouter.get('/cambridge/entries', academicsController.listExamEntries);
academicsModuleRouter.post(
  '/cambridge/entries',
  validateRequest(createExamEntryBodySchema),
  academicsController.createOrUpdateExamEntry
);
academicsModuleRouter.post(
  '/cambridge/results/release',
  validateRequest(releaseCambridgeResultsBodySchema),
  academicsController.releaseCambridgeResults
);

// Batch Student Promotions (Phase 2)
academicsModuleRouter.get('/promotions', academicsController.listPromotions);
academicsModuleRouter.post(
  '/promotions',
  validateRequest(promoteStudentsBodySchema),
  academicsController.promoteStudents
);
