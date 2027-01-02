import { withBasePath } from "../data";

/** The fogged window from the home page behind the top of the page. Under it the same city, far out of focus, stays behind the rest of the page and goes by slowly as you scroll. */
export default function Backdrop() {
  return (
    <>
      <div aria-hidden className="city"><img src={withBasePath("/night/city.webp")} alt="" width={1200} height={480} /></div>
      <div aria-hidden className="backdrop">
        <img src={withBasePath("/night/glass.webp")} alt="" width={1920} height={1000} fetchPriority="high" />
      </div>
    </>
  );
}
