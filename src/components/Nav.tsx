import Link from "next/link";

const links = [
  { href: "/", label: "Home" },
  { href: "/roster", label: "Roster" },
  { href: "/setup", label: "Setup" },
];

export function Nav({ current }: { current?: string }) {
  return (
    <header className="border-b border-stone-200 bg-[#f7f4ef]">
      <div className="mx-auto flex max-w-350 items-center justify-between gap-4 px-4 py-3">
        <Link href="/" className="font-semibold tracking-tight text-stone-900">
          DataStraw Roster
        </Link>
        <nav className="flex gap-1 text-sm">
          {links.map((link) => {
            const active = current === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`rounded px-3 py-1.5 ${active
                    ? "bg-stone-900 text-white"
                    : "text-stone-700 hover:bg-stone-200"
                  }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
