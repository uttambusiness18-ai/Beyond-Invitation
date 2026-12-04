const test = require("node:test");
const assert = require("node:assert/strict");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const { JSDOM } = require("jsdom");
const { load } = require("./channels/helper.cjs");
const { ImageConfigContext } = require("next/dist/shared/lib/image-config-context.shared-runtime");
const { imageConfigDefault } = require("next/dist/shared/lib/image-config");
const { PHASE_PRODUCTION_BUILD } = require("next/constants");
const imageConfig = { ...imageConfigDefault, ...require("../next.config")(PHASE_PRODUCTION_BUILD).images };

const linkMocks = {
  "@/components/NavigationLink": ({ children, ...props }) => React.createElement("a", props, children),
};
const { default: WholesaleHero } = load("components/wholesale/WholesaleHero.tsx", linkMocks);
const { default: Footer } = load("components/Footer.tsx", linkMocks);
const { default: CloudinaryImage } = load("components/CloudinaryImage.tsx");
const { WHOLESALE_IMAGE } = load("lib/wholesale-content.ts");
const { BRAND_LOGO, SITE_NAME } = load("lib/site-config.ts");

const configured = element => React.createElement(ImageConfigContext.Provider, { value: imageConfig }, element);

function assertDirectResponsiveImage(img, original, quality) {
  assert.ok(img, "image must be present in server-rendered HTML");
  const srcset = img.getAttribute("srcset");
  assert.ok(srcset, "retain responsive image candidates");
  const candidates = srcset.split(", ").map(candidate => candidate.split(" ")[0]);
  for (const src of [img.getAttribute("src"), ...candidates]) {
    const url = new URL(src);
    assert.equal(url.origin, new URL(original).origin);
    assert.ok(url.pathname.endsWith(new URL(original).pathname.split("/upload/")[1]));
    assert.match(url.pathname, /\/image\/upload\/c_limit,w_\d+,q_\d+,f_auto\//);
    assert.ok(url.pathname.includes(`,q_${quality},`));
    assert.doesNotMatch(src, /\/_next\/image/);
  }
}

test("wholesale banner renders responsive Cloudinary URLs before hydration", () => {
  const dom = new JSDOM(renderToStaticMarkup(configured(React.createElement(WholesaleHero))));
  try {
    const img = dom.window.document.querySelector("img");
    assertDirectResponsiveImage(img, WHOLESALE_IMAGE.url, 90);
    assert.equal(img.alt, WHOLESALE_IMAGE.alt);
    assert.equal(img.sizes, "100vw");
    assert.equal(img.getAttribute("data-nimg"), "fill");
    assert.equal(img.style.position, "absolute");
    const preload = dom.window.document.querySelector('link[rel="preload"][as="image"]');
    assert.equal(preload.getAttribute("imagesrcset"), img.getAttribute("srcset"));
  } finally {
    dom.window.close();
  }
});

test("footer logo renders directly from Cloudinary with its existing size and alternative text", () => {
  const dom = new JSDOM(renderToStaticMarkup(configured(React.createElement(Footer))));
  try {
    const img = dom.window.document.querySelector("footer img");
    assertDirectResponsiveImage(img, BRAND_LOGO.src, 75);
    assert.equal(img.alt, SITE_NAME);
    assert.equal(img.width, 208);
    assert.equal(img.height, 156);
    assert.match(img.getAttribute("srcset"), / 1x, .* 2x$/);
  } finally {
    dom.window.close();
  }
});

test("unavailable Cloudinary transformations retry the original image and reset for a new source", async t => {
  const dom = new JSDOM('<div id="root"></div>', { url: "https://example.test" });
  const originals = new Map();
  for (const [name, value] of Object.entries({
    window: dom.window, document: dom.window.document, navigator: dom.window.navigator,
    IS_REACT_ACT_ENVIRONMENT: true,
  })) {
    originals.set(name, Object.getOwnPropertyDescriptor(global, name));
    Object.defineProperty(global, name, { configurable: true, writable: true, value });
  }
  const root = require("react-dom/client").createRoot(dom.window.document.getElementById("root"));
  t.after(async () => {
    await React.act(async () => root.unmount());
    dom.window.close();
    for (const [name, descriptor] of originals) {
      if (descriptor) Object.defineProperty(global, name, descriptor);
      else delete global[name];
    }
  });
  let failures = 0;
  const render = src => React.act(async () => root.render(configured(React.createElement(CloudinaryImage, {
    src, alt: "Invitation artwork", width: 208, height: 156, onError: () => failures++,
  }))));
  const image = () => dom.window.document.querySelector("img");
  await render(BRAND_LOGO.src);
  assertDirectResponsiveImage(image(), BRAND_LOGO.src, 75);
  await React.act(async () => image().dispatchEvent(new dom.window.Event("error")));
  assert.equal(image().src, BRAND_LOGO.src);
  assert.equal(image().getAttribute("srcset"), null);
  assert.equal(failures, 0, "the original image gets a chance to load first");
  await React.act(async () => image().dispatchEvent(new dom.window.Event("error")));
  assert.equal(failures, 1);
  await render(WHOLESALE_IMAGE.url);
  assertDirectResponsiveImage(image(), WHOLESALE_IMAGE.url, 75);
});
