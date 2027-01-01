// Only the confirmed, retired December 2026 portal rehearsals. Never match on
// display names, email, fee, or lifecycle status: genuine records share those.
// Apply to operational lists only. Audit and Drive readers retain full history.
const ids = (...values: string[]) => `(${values.join(",")})`;

export const retiredQa = {
  consultants: ids(
    "f3d75fac-0152-44d5-a939-337e5f2618ee",
    "8fccbfa2-cfa7-4865-ba95-8f2782f0dcee",
    "b2ff2152-7a15-4a59-8230-b53b0260d3fa",
    "7b171ece-9f88-418b-8e14-fd9baf0a4f36",
    "96c3a971-e531-40fe-ac67-dc6e3fe9f898",
    "ac4ff699-de1e-4989-a528-9ac9bda33e0e",
  ),
  projects: ids(
    "4ff50abb-cfcd-42e0-b08e-28f4c39a0254",
    "f1596b99-6511-4fd4-9792-72cbeaa30691",
    "11c122fa-78b8-4ec2-837e-fc7b12f1959b",
    "a6e2d393-672d-41b6-a1c9-3bc021fac9a0",
  ),
  organisations: ids(
    "863ea70e-4649-4049-bd33-c6bdffdf5c7c",
    "26075fb0-9a15-406d-bb2f-855fa57eb6ef",
    "ad76266d-c506-4f97-89de-34cac7b1a496",
  ),
  documents: ids(
    "99def081-4d7b-436c-a33a-ddd9ddb4260e",
    "80834736-26b3-4211-b9c2-be4a954f9943",
  ),
  supplierUpload: "a1e777d2-fa8e-4d83-8672-be86109af96a",
} as const;
