import { withBasePath } from "../data";

/** The fogged window from the home page, behind the top of the page and running out into the dark. */
export default function Backdrop() {
  return (
    <div aria-hidden className="backdrop">
      <img src={withBasePath("/night/glass.webp")} alt="" width={1920} height={1000} fetchPriority="high" />
    </div>
  );
}
