/** The text under a calculator. Runs at build time, so it is in the HTML for readers and search engines. */
import { loadCalcs } from "./load";

export async function Guide({ slug, file }: { slug: string; file: string }) {
  const calc = (await loadCalcs(file)).find((item) => item.slug === slug);
  if (!calc) return null;
  const { guide, references } = calc;
  return (
    <>
      <h2>When to use it</h2>
      <p>{guide.use}</p>
      <h2>How it is worked out</h2>
      <ul>
        {guide.method.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <h2>Limits</h2>
      <ul>
        {guide.cautions.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <h2>References</h2>
      <ol>
        {references.map(({ text, url }) => (
          <li key={text}>
            {url ? (
              <a href={url} rel="noopener">
                {text}
              </a>
            ) : (
              text
            )}
          </li>
        ))}
      </ol>
      <p>
        For trained health professionals and students. The result supports your judgement and your local protocol; it does not replace them.
        Everything you enter stays on your device.
      </p>
    </>
  );
}
