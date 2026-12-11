import { LinkButton } from "./Button";

export function Empty({ title, body, action, href }: { title: string; body?: string; action?: string; href?: string }) {
  return (
    <div className="py-14 text-center">
      <p className="font-display text-lg font-semibold">{title}</p>
      {body && <p className="text-muted-foreground mt-1.5 max-w-sm mx-auto">{body}</p>}
      {action && href && (
        <LinkButton href={href} variant="secondary" className="mt-5">
          {action}
        </LinkButton>
      )}
    </div>
  );
}
