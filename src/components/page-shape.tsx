/** What stands where a page will be, while the app starts: a title and a few rows. src/index.css says when it shows. */
export function PageShape() {
  return (
    <div data-page-shape="" aria-hidden="true">
      <div className="hub-wait h-9 w-56 max-w-full rounded-md sm:h-11 sm:w-80" />
      <div className="mt-8 space-y-3">
        {["w-full", "w-11/12", "w-full", "w-10/12", "w-11/12"].map((width, i) => <div key={i} className={`hub-wait h-12 max-w-3xl rounded-md ${width}`} />)}
      </div>
    </div>
  );
}
