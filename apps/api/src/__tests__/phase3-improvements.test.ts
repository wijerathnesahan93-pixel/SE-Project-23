import test from 'node:test';
import assert from 'node:assert/strict';
import { ParentService } from '../modules/parent/parent.service';
import type { ParentRepository } from '../modules/parent/parent.repository';
import { UsersService } from '../modules/users/users.service';
import type { UsersRepository } from '../modules/users/users.repository';
import { BadRequestError } from '../core/AppError';

test('ParentService.getChildProgress includes PENDING, SUBMITTED, OVERDUE, and GRADED assignments (US-081)', async () => {
  const mockRepo = {
    isParentLinkedToStudent: async () => true,
    fetchChildProgressData: async () => ({
      terms: [{ id: 't1', name: 'Term 1' }],
      subjects: [{ id: 's1', name: 'Computer Science', code: '9618' }],
      coursework: [
        {
          submission_id: 'sub_1',
          assignment_id: 'asg_1',
          title: 'MCQ Quiz 1',
          subject_id: 's1',
          subject_name: 'Computer Science',
          topic_name: 'Logic Gates',
          assignment_type: 'MCQ',
          max_mark: '100',
          final_score: '85',
          final_percentage: '85',
          final_feedback: 'Well done',
          status: 'GRADED',
        },
        {
          submission_id: 'pending_asg_2',
          assignment_id: 'asg_2',
          title: 'Essay Assignment',
          subject_id: 's1',
          subject_name: 'Computer Science',
          topic_name: 'Algorithms',
          assignment_type: 'ESSAY',
          max_mark: '50',
          final_score: null,
          final_percentage: null,
          final_feedback: null,
          status: 'PENDING',
        },
      ],
      examMarks: [],
      topicBreakdown: [],
    }),
  } as unknown as ParentRepository;

  const service = new ParentService(mockRepo);
  const res = await service.getChildProgress('par_1', 'stu_1', {});
  assert.equal(res.coursework.length, 2);
  assert.equal(res.coursework[0].status, 'GRADED');
  assert.equal(res.coursework[0].awardedScore, 85);
  assert.equal(res.coursework[1].status, 'PENDING');
  assert.equal(res.coursework[1].awardedScore, null);
  assert.equal(res.coursework[1].scoreFormatted, 'Pending');
});

test('UsersService.updateUser preserves actual is_active status and rejects invalid roles (US-009)', async () => {
  const mockRepo = {
    findUserById: async () => ({
      id: 'usr_1',
      email: 'stu@lpf.lk',
      role: 'STUDENT',
      is_active: false,
    }),
    updateUserWithAudit: async () => {},
  } as unknown as UsersRepository;

  const service = new UsersService(mockRepo);
  await assert.rejects(
    () => service.updateUser('usr_1', { role: 'SUPERADMIN' }, 'usr_admin_01'),
    (err: unknown) => err instanceof BadRequestError && err.code === 'INVALID_ROLE'
  );

  const updated = await service.updateUser(
    'usr_1',
    { firstName: 'Kasun', lastName: 'Perera', role: 'STUDENT' },
    'usr_admin_01'
  );
  assert.equal(updated.status, 'INACTIVE');
});
