/** The logistics department, matched by its Arabic or English name. */
export const isLogisticsDepartment = (d?: { nameAr?: string; nameEn?: string } | null) =>
  !!d && (/لوجست/.test(d.nameAr ?? "") || /logist/i.test(d.nameEn ?? ""));
