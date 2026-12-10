// A person's picture, or the first letter of their name when they have none.
export function Avatar({ name, url, className }: { name: string; url: string | null | undefined; className?: string }) {
  return url ? (
    <img className={className} src={url} alt="" style={{ objectFit: "cover" }} />
  ) : (
    <span className={className}>{name.slice(0, 1).toUpperCase()}</span>
  );
}
