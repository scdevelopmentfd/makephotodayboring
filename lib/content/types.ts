export type LessonDownload = {
  title: string;
  file: string;
  description: string;
};

export type Lesson = {
  slug: string;
  title: string;
  summary: string;
  position: number;
  moduleSlug: string;
  freePreview: boolean;
  videoId: string;
  duration: string;
  downloads: LessonDownload[];
  steps: string[];
  toolLink: boolean;
  body: string;
};

export type CourseModule = {
  slug: string;
  title: string;
  summary: string;
  position: number;
  lessons: Lesson[];
};

export type Course = {
  modules: CourseModule[];
  lessons: Lesson[];
};
