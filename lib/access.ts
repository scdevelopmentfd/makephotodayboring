export type AccessKind = "course" | "tool";

export type AccessGrant = {
  access: AccessKind;
  status: "active" | "revoked";
  startsAt: Date;
  endsAt: Date | null;
};

export type Gate =
  | { kind: "allow" }
  | { kind: "login"; next: string }
  | { kind: "buy-course" }
  | { kind: "renew-tool" };

function isOpen(grant: AccessGrant, now: Date): boolean {
  if (grant.status !== "active") return false;
  if (grant.startsAt.getTime() > now.getTime()) return false;
  if (grant.endsAt === null) return true;
  return grant.endsAt.getTime() > now.getTime();
}

export function hasCourseAccess(grants: AccessGrant[], now: Date): boolean {
  return grants.some((grant) => grant.access === "course" && isOpen(grant, now));
}

export function hasToolAccess(grants: AccessGrant[], now: Date): boolean {
  return grants.some(
    (grant) => grant.access === "tool" && grant.endsAt !== null && isOpen(grant, now),
  );
}

export function toolEndsAt(grants: AccessGrant[], now: Date): Date | null {
  const open = grants.filter(
    (grant) => grant.access === "tool" && grant.endsAt !== null && isOpen(grant, now),
  );
  if (open.length === 0) return null;
  return open.reduce((latest, grant) => {
    const end = grant.endsAt as Date;
    return end > latest ? end : latest;
  }, open[0].endsAt as Date);
}

export function gateLesson(input: {
  signedIn: boolean;
  freePreview: boolean;
  grants: AccessGrant[];
  now: Date;
  next: string;
}): Gate {
  if (input.freePreview || hasCourseAccess(input.grants, input.now)) return { kind: "allow" };
  if (!input.signedIn) return { kind: "login", next: input.next };
  return { kind: "buy-course" };
}

export function gateTool(input: {
  signedIn: boolean;
  grants: AccessGrant[];
  now: Date;
  next: string;
}): Gate {
  if (!input.signedIn) return { kind: "login", next: input.next };
  if (hasToolAccess(input.grants, input.now)) return { kind: "allow" };
  if (hasCourseAccess(input.grants, input.now)) return { kind: "renew-tool" };
  return { kind: "buy-course" };
}

export function canDownloadLesson(input: {
  freePreview: boolean;
  grants: AccessGrant[];
  now: Date;
}): boolean {
  return input.freePreview || hasCourseAccess(input.grants, input.now);
}
