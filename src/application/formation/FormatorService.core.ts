import type { ITrackRepository } from '@/infrastructure/formation/TrackRepository';
import type { IProgressRepository } from '@/infrastructure/formation/ProgressRepository';
import type { ILessonRepository } from '@/infrastructure/formation/LessonRepository';
import type { trackEnrollmentRepository } from '@/infrastructure/enrollment/TrackEnrollmentRepository';
import type { FormationTrack, LessonProgress } from '@/domain/formation/types';
import type { FirebaseUser } from '@/types/firebase-entities';
import {
  activityBand,
  ACTIVITY_BAND_LABELS,
  type ActivityBand,
} from '@/domain/formation/activityBand';

export { activityBand, ACTIVITY_BAND_LABELS, type ActivityBand };

export interface StudentSummary {
  user: FirebaseUser;
  trackIds: string[];
  totalLessonsTouched: number;
  totalLessonsCompleted: number;
  lastActivityAt: string | null;
}

export interface FormatorScope {
  tracks: FormationTrack[];
  students: StudentSummary[];
  stats: FormatorStats;
}

export interface FormatorStats {
  totalStudents: number;
  activeLast7d: number;
  attention7to14d: number;
  staleOver14d: number;
  neverStarted: number;
  totalLessonsCompleted: number;
  totalLessonsTouched: number;
  completionRate: number | null;
  byTrack: Array<{
    track: FormationTrack;
    studentCount: number;
    completedLessons: number;
    touchedLessons: number;
    totalLessons: number | null;
    rate: number | null;
  }>;
}

export interface FormatorServiceDeps {
  tracks: Pick<ITrackRepository, 'findAll' | 'findByFormator'>;
  progress: {
    findByTracks(trackIds: string[]): Promise<LessonProgress[]>;
    findByUser(userId: string): Promise<LessonProgress[]>;
  };
  lessons: Pick<ILessonRepository, 'findByIds'>;
  enrollments: Pick<typeof trackEnrollmentRepository, 'findApprovedByTracks'>;
  getUser: (uid: string) => Promise<FirebaseUser | null>;
  getTrackLessonCounts: (trackIds: string[]) => Promise<Map<string, number>>;
}

export class FormatorService {
  constructor(private readonly deps: FormatorServiceDeps) {}

  async getMyTracks(userId: string, isAdmin: boolean): Promise<FormationTrack[]> {
    if (isAdmin) {
      return this.deps.tracks.findAll();
    }
    return this.deps.tracks.findByFormator(userId);
  }

  async getMyStudents(userId: string, isAdmin: boolean): Promise<FormatorScope> {
    const tracks = await this.getMyTracks(userId, isAdmin);
    if (tracks.length === 0) {
      return {
        tracks: [],
        students: [],
        stats: {
          totalStudents: 0,
          activeLast7d: 0,
          attention7to14d: 0,
          staleOver14d: 0,
          neverStarted: 0,
          totalLessonsCompleted: 0,
          totalLessonsTouched: 0,
          completionRate: null,
          byTrack: [],
        },
      };
    }

    const trackIds = tracks.map((t) => t.id);
    const [progresses, enrollments] = await Promise.all([
      this.deps.progress.findByTracks(trackIds),
      this.deps.enrollments.findApprovedByTracks(trackIds).catch(() => []),
    ]);

    const byUser = new Map<string, LessonProgress[]>();
    for (const p of progresses) {
      if (!byUser.has(p.user_id)) byUser.set(p.user_id, []);
      byUser.get(p.user_id)!.push(p);
    }

    const enrolledTracksByUser = new Map<string, Set<string>>();
    for (const e of enrollments) {
      if (!byUser.has(e.user_id)) byUser.set(e.user_id, []);
      if (!enrolledTracksByUser.has(e.user_id)) enrolledTracksByUser.set(e.user_id, new Set());
      enrolledTracksByUser.get(e.user_id)!.add(e.track_id);
    }

    const uids = Array.from(byUser.keys());
    const users = await Promise.all(uids.map((uid) => this.deps.getUser(uid).catch(() => null)));

    const students: StudentSummary[] = [];
    users.forEach((user, i) => {
      if (!user) return;
      const list = byUser.get(uids[i]) ?? [];
      const completed = list.filter((p) => p.status === 'completed').length;
      const lastUpdated =
        list
          .map((p) => p.updated_at ?? '')
          .filter(Boolean)
          .sort()
          .pop() ?? null;
      const doProgresso = list.map((p) => p.track_id);
      const daMatricula = Array.from(enrolledTracksByUser.get(uids[i]) ?? []);

      students.push({
        user,
        trackIds: Array.from(new Set([...doProgresso, ...daMatricula])),
        totalLessonsTouched: list.length,
        totalLessonsCompleted: completed,
        lastActivityAt: lastUpdated,
      });
    });
    students.sort((a, b) => (b.lastActivityAt ?? '').localeCompare(a.lastActivityAt ?? ''));

    let activeLast7d = 0,
      attention7to14d = 0,
      staleOver14d = 0,
      neverStarted = 0;
    for (const s of students) {
      const faixa = activityBand(s.lastActivityAt);
      if (faixa === 'never') neverStarted++;
      else if (faixa === 'active') activeLast7d++;
      else if (faixa === 'attention') attention7to14d++;
      else staleOver14d++;
    }
    const totalLessonsCompleted = students.reduce((acc, s) => acc + s.totalLessonsCompleted, 0);
    const totalLessonsTouched = students.reduce((acc, s) => acc + s.totalLessonsTouched, 0);

    const lessonCounts = await this.deps
      .getTrackLessonCounts(trackIds)
      .catch(() => new Map<string, number>());

    const byTrack = tracks.map((t) => {
      const trackProgresses = progresses.filter((p) => p.track_id === t.id);
      const studentCount = new Set(trackProgresses.map((p) => p.user_id)).size;
      const completed = trackProgresses.filter((p) => p.status === 'completed').length;
      const lessonsPerStudent = lessonCounts.get(t.id) ?? null;
      const possible = lessonsPerStudent !== null ? lessonsPerStudent * studentCount : null;
      return {
        track: t,
        studentCount,
        completedLessons: completed,
        touchedLessons: trackProgresses.length,
        totalLessons: lessonsPerStudent,
        rate:
          possible && possible > 0 ? Math.min(100, Math.round((completed / possible) * 100)) : null,
      };
    });

    const trilhasComTaxa = byTrack.filter((b) => b.rate !== null);
    const completionRate =
      trilhasComTaxa.length > 0
        ? Math.round(
            trilhasComTaxa.reduce((acc, b) => acc + (b.rate ?? 0), 0) / trilhasComTaxa.length,
          )
        : null;

    return {
      tracks,
      students,
      stats: {
        totalStudents: students.length,
        activeLast7d,
        attention7to14d,
        staleOver14d,
        neverStarted,
        totalLessonsCompleted,
        totalLessonsTouched,
        completionRate,
        byTrack,
      },
    };
  }

  async getStudentDetail(
    formatorId: string,
    isAdmin: boolean,
    studentId: string,
  ): Promise<{
    student: FirebaseUser | null;
    tracks: FormationTrack[];
    progressesByTrack: Map<string, LessonProgress[]>;
    lessonCounts: Map<string, number>;
  }> {
    const tracks = await this.getMyTracks(formatorId, isAdmin);
    const trackIds = new Set(tracks.map((t) => t.id));
    const [all, student] = await Promise.all([
      this.deps.progress.findByUser(studentId),
      this.deps.getUser(studentId).catch(() => null),
    ]);
    const filtered = all.filter((p) => trackIds.has(p.track_id));

    const grouped = new Map<string, LessonProgress[]>();
    for (const p of filtered) {
      if (!grouped.has(p.track_id)) grouped.set(p.track_id, []);
      grouped.get(p.track_id)!.push(p);
    }

    const visibleTracks = tracks.filter((t) => grouped.has(t.id));
    const lessonCounts = await this.deps
      .getTrackLessonCounts(visibleTracks.map((t) => t.id))
      .catch(() => new Map<string, number>());

    return { student, tracks: visibleTracks, progressesByTrack: grouped, lessonCounts };
  }

  async resolveLessonTitles(progresses: LessonProgress[]): Promise<Map<string, string>> {
    const ids = Array.from(new Set(progresses.map((p) => p.lesson_id)));
    const lessons = await this.deps.lessons.findByIds(ids);
    const map = new Map<string, string>();
    for (const l of lessons) map.set(l.id, l.title);
    return map;
  }
}
