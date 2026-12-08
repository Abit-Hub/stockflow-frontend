import { describe, expect, it } from "vitest";
import { groupNav, navFor } from "@/components/shell/nav";

const hrefs = (role: "OWNER" | "MANAGER" | "TECHNICIAN", dist: boolean) => navFor(role, dist).map((i) => i.href);
const tabs = (role: "OWNER" | "MANAGER" | "TECHNICIAN", dist: boolean) => navFor(role, dist).filter((i) => i.tab).map((i) => i.label);

describe("menu by business type", () => {
  it("a distribution business never links to the point of sale", () => {
    for (const role of ["OWNER", "MANAGER", "TECHNICIAN"] as const) expect(hrefs(role, true)).not.toContain("/dashboard/pos");
  });
  it("a shop still sells at the till", () => {
    expect(hrefs("OWNER", false)).toContain("/dashboard/pos");
    expect(tabs("OWNER", false)).toEqual(["Dashboard", "Point of sale", "Products", "Sales"]);
  });
  it("distribution phone tabs are Today, Day sheet, Stock, Production", () => {
    expect(tabs("OWNER", true)).toEqual(["Today", "Day sheet", "Stock", "Production"]);
  });
  it("renames only for distribution", () => {
    expect(navFor("OWNER", true).find((i) => i.href === "/dashboard/products")?.label).toBe("Stock");
    expect(navFor("OWNER", false).find((i) => i.href === "/dashboard/products")?.label).toBe("Products");
    expect(navFor("OWNER", true).find((i) => i.href === "/dashboard/sales")?.label).toBe("Sales log");
  });
  it("only a cashier in a distribution business gets its own ledger photo entry", () => {
    expect(hrefs("TECHNICIAN", true)).toContain("/dashboard/dispatch/ledger");
    expect(hrefs("TECHNICIAN", false)).not.toContain("/dashboard/dispatch/ledger");
    for (const role of ["OWNER", "MANAGER"] as const) expect(hrefs(role, true)).not.toContain("/dashboard/dispatch/ledger");
  });
  it("a cashier still sees the stock list and sync", () => {
    expect(hrefs("TECHNICIAN", true)).toEqual(expect.arrayContaining(["/dashboard/products", "/dashboard/sync"]));
  });

  it("stock counts are for owners and managers of distribution businesses only", () => {
    for (const role of ["OWNER", "MANAGER"] as const) {
      expect(hrefs(role, true)).toContain("/dashboard/stock-counts");
      expect(hrefs(role, false)).not.toContain("/dashboard/stock-counts");
    }
    expect(hrefs("TECHNICIAN", true)).not.toContain("/dashboard/stock-counts");
  });

  it("the bank page is for owners, managers and cashiers of distribution businesses only", () => {
    for (const role of ["OWNER", "MANAGER"] as const) {
      expect(hrefs(role, true)).toContain("/dashboard/bank");
      expect(hrefs(role, false)).not.toContain("/dashboard/bank");
    }
    // a cashier takes the POS payments, so ticks them here
    expect(hrefs("TECHNICIAN", true)).toContain("/dashboard/bank");
    expect(hrefs("TECHNICIAN", false)).not.toContain("/dashboard/bank");
  });

  it("a distribution menu sits under Today, Money, Stock and Manage, with nothing left ungrouped", () => {
    for (const role of ["OWNER", "MANAGER", "TECHNICIAN"] as const) {
      const groups = groupNav(navFor(role, true));
      expect(groups.every((g) => g.group !== null)).toBe(true);
      expect(groups.flatMap((g) => g.items).length).toBe(navFor(role, true).length);
    }
    expect(groupNav(navFor("OWNER", true)).map((g) => g.group)).toEqual(["Today", "Money", "Stock", "Manage"]);
    expect(groupNav(navFor("OWNER", true))[1].items.map((i) => i.label)).toEqual(["Bank", "Debtors", "Customers", "Approvals", "Sales log"]);
  });

  it("a cashier's first four pages (his phone tabs) are Ledger photo, Bank, Stock, Sync", () => {
    expect(navFor("TECHNICIAN", true).slice(0, 4).map((i) => i.label)).toEqual(["Ledger photo", "Bank", "Stock", "Sync"]);
  });
});
