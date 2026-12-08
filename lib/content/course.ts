import { cacheLife } from "next/cache";
import { loadCourse } from "@/lib/content/load-course";
import type { Course } from "@/lib/content/types";

export async function getCourse(): Promise<Course> {
  "use cache";
  cacheLife("days");
  return loadCourse();
}
