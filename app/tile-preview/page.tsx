"use client";
import { Avatar } from "@/app/components/ds/Avatar";
import { companyName } from "@/app/lib/names";
import { titleCase } from "@/app/lib/text";

// Preview only (never merged): the logo tile at a few corner sizes, inside the row highlight
// pill (16px corners, 12px in) and inside a fully round chip.
const SYMS = ["RELIANCE", "TCS", "HDFCBANK", "INFY", "ITC", "SBIN", "BHARTIARTL", "ETERNAL", "IRCTC", "MARUTI", "AXISCADES", "APOLLO", "SANCO", "WINSOME", "BDR", "DESTINY"];
const TV = ["LICNFNHGP", "GOLDBETA", "MONEXT50", "SIDDHICOTS", "DIGISPICE", "EFACTOR", "VOLTAMP", "RADIANTCMS", "ESSARSHPNG", "MAZDA", "RVTH", "DPSCLTD", "PRAKASHSTL", "IITL", "DENORA", "ENSER", "NHIT", "NATCAPSUQ", "ECAPINSURE", "IPSL", "EQUITASBNK", "RCDL", "NECCLTD", "DREDGECORP", "WALCHANNAG", "RKEC", "GARFIBRES", "INDOCO", "SHANTIGOLD", "SHAKTIPUMP", "DTL", "RTL", "SADBHAV", "MONOPHARMA", "DISHTV", "INDIGRID", "DIFFNKG", "RELTD", "GICHSGFIN", "KINGFA", "NAVKARCORP", "GML", "RAJRILTD", "GALAPREC", "ROSSELLIND", "KSB", "REXPRO", "VIVIANA", "SPCENET", "HATSUN", "FELDVR", "RUSTOMJEE", "SHIVAUM", "HEXATRADEX", "MEGATHERM", "EUROTEXIND", "RATNAMANI", "SURAJLTD", "DUCON", "RITCO", "DRONE", "SEPC", "IBLFL", "PIONEEREMB", "SPAL", "QUADFUTURE", "NEPHROPLUS", "UNICHEMLAB", "LAMOSAIC", "ORIENTCER"];
const RADII = ["34%"];

export default function Page() {
  return (
    <div className="p-6 grid gap-8 max-w-xl">
      <div className="flex flex-wrap gap-3">
        {TV.map((s) => (
          <Avatar key={s} symbol={s} name={companyName(s)} />
        ))}
      </div>
      {RADII.map((r) => (
        <section key={r} style={{ ["--tile-radius" as string]: r }}>
          <div className="text-sm font-semibold mb-3">Corners {r}</div>
          <div className="flex flex-wrap gap-2 mb-4">
            {["RELIANCE", "TCS", "SANCO"].map((s) => (
              <span key={s} className="inline-flex items-center gap-2 h-10 rounded-full bg-muted pl-1 pr-4 [--tile-radius:40%] text-sm font-semibold">
                <Avatar symbol={s} name={companyName(s)} size={32} />
                {s}
              </span>
            ))}
          </div>
          {SYMS.map((s, i) => (
            <div key={s} className={"flex items-center gap-3 py-3 px-3 rounded-[16px] " + (i % 2 === 0 ? "bg-muted/70" : "")}>
              <Avatar symbol={s} name={companyName(s)} />
              <div className="min-w-0">
                <div className="font-semibold">{s}</div>
                <div className="text-sm text-muted-foreground truncate">{titleCase(companyName(s))}</div>
              </div>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}
