import { Camera, ClipboardList, Landmark, Users } from "lucide-react";

const proofs = [
  { icon: Camera, title: "Read the page", body: "Take a photo of the day's page. The app reads what went out, what came back and what was spent. You only look at what it was unsure of." },
  { icon: Users, title: "Know who paid", body: "Name who bought and whether they paid cash, transfer, card or credit. Credit goes onto the customer's account, ready to chase." },
  { icon: Landmark, title: "Check the bank", body: "Tick transfers and card payments off against your bank statement, and see at once what has not arrived." },
  { icon: ClipboardList, title: "Count the store", body: "Weekly counts are compared with what was made and what went out, so a shortage shows the week it happens." },
];

export function Proofs() {
  return (
    <section id="how" aria-labelledby="how-title" className="border-y border-border bg-surface">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-8 sm:py-20">
        <h2 id="how-title" className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
          From the book to the numbers
        </h2>
        <ul className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {proofs.map((p) => (
            <li key={p.title} className="space-y-3">
              <span aria-hidden className="grid size-11 place-items-center rounded-lg bg-primary-soft text-primary-soft-foreground">
                <p.icon className="size-6" />
              </span>
              <h3 className="font-display text-xl font-bold">{p.title}</h3>
              <p className="leading-relaxed text-muted-foreground">{p.body}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
