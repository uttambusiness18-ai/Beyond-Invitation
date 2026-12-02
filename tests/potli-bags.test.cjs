const assert = require("node:assert/strict");
const test = require("node:test");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const { JSDOM } = require("jsdom");
const { load } = require("./channels/helper.cjs");

const componentMocks = {
  "./PotliBags.module.css": new Proxy(
    {},
    { get: (_target, key) => String(key) },
  ),
  "next/link": ({ children, ...props }) =>
    React.createElement("a", props, children),
  "@/components/ProductImage": ({ src, alt, onError, loading, className }) =>
    React.createElement("img", { src, alt, onError, loading, className }),
};

const fixture = (slug, overrides = {}) => ({
  slug,
  name: `Potli bag ${slug}`,
  subject: "Potli Bags",
  images: [`/products/${slug}.webp`],
  imageAlt: `Handmade Potli bag ${slug}`,
  ...overrides,
});

function serverComponent(read) {
  return load("components/home/PotliBags.tsx", {
    ...componentMocks,
    "@/lib/catalog-browse": { fetchCatalogProductPage: read },
  }).default;
}

test("Potli showcase requests the exact subject and links only photographed Potli products", async () => {
  const requests = [];
  const PotliBags = serverComponent(async (options) => {
    requests.push(options);
    return {
      products: [
        fixture("red"),
        fixture("gold", { subject: "  POTLI BAGS  ", images: ["gold.webp"] }),
        fixture("card", { subject: "Wedding Card" }),
        fixture("missing", { images: [] }),
        fixture("private", { images: ["/private/files/private.webp"] }),
        fixture("video", { images: ["https://example.test/preview.mp4"] }),
      ],
      nextOffset: null,
      total: 6,
    };
  });
  const dom = new JSDOM(renderToStaticMarkup(await PotliBags()));
  try {
    const document = dom.window.document;
    assert.deepEqual(requests, [{ subjects: ["potli bags"] }]);
    assert.equal(
      document.querySelector("h2").textContent,
      "Explore our Potli Bags",
    );
    const productLinks = [
      ...document.querySelectorAll('a[href^="/products/"]'),
    ];
    assert.deepEqual(
      productLinks.map((link) => link.getAttribute("href")),
      ["/products/red", "/products/gold"],
    );
    assert.ok(
      productLinks.every((link) =>
        link.getAttribute("aria-label")?.startsWith("View "),
      ),
    );
    assert.deepEqual(
      [...document.querySelectorAll("img")].map((image) =>
        image.getAttribute("src"),
      ),
      ["/products/red.webp", "/products/gold.webp"],
    );
    assert.ok(
      [...document.querySelectorAll("img")].every(
        (image) => image.alt && image.getAttribute("loading") === "lazy",
      ),
    );
    assert.equal(
      document.querySelector('a[href="/potli-bags"]').textContent,
      "View all Potli Bags",
    );
  } finally {
    dom.window.close();
  }
});

test("an empty Potli collection keeps its exact heading and collection destination", async () => {
  const PotliBags = serverComponent(async () => ({
    products: [],
    total: 0,
    nextOffset: null,
  }));
  const dom = new JSDOM(renderToStaticMarkup(await PotliBags()));
  try {
    const document = dom.window.document;
    assert.equal(
      document.querySelector("h2").textContent,
      "Explore our Potli Bags",
    );
    assert.match(document.body.textContent, /More Potli Bags are on their way/);
    assert.ok(document.querySelector('a[href="/potli-bags"]'));
    assert.equal(document.querySelectorAll("button,img").length, 0);
  } finally {
    dom.window.close();
  }
});

test("a catalogue failure is contained within the Potli section", async (t) => {
  t.mock.method(console, "warn", () => {});
  const PotliBags = serverComponent(async () => {
    throw new Error("Fixture catalogue outage");
  });
  const section = await PotliBags();
  const dom = new JSDOM(
    renderToStaticMarkup(
      React.createElement(
        "main",
        null,
        React.createElement("p", null, "Other homepage content"),
        section,
      ),
    ),
  );
  try {
    const document = dom.window.document;
    assert.match(document.body.textContent, /Other homepage content/);
    assert.match(
      document.body.textContent,
      /Our Potli Bags are temporarily unavailable/,
    );
    assert.equal(
      document.querySelector("h2").textContent,
      "Explore our Potli Bags",
    );
    assert.ok(document.querySelector('a[href="/potli-bags"]'));
    assert.equal(document.querySelectorAll("img,button").length, 0);
  } finally {
    dom.window.close();
  }
});

async function carouselHarness(t, count = 5) {
  const dom = new JSDOM(
    "<!doctype html><html><body><div id='root'></div></body></html>",
    { url: "https://example.test/" },
  );
  const frames = new Map();
  let frameId = 0;
  const requestFrame = (callback) => {
    const id = ++frameId;
    frames.set(id, callback);
    return id;
  };
  const cancelFrame = (id) => frames.delete(id);
  const originals = new Map();
  const geometry = dom.window.HTMLElement.prototype;
  Object.defineProperties(geometry, {
    offsetLeft: {
      configurable: true,
      get() {
        return this.parentElement?.id === "potli-bags-carousel"
          ? 350 + Array.from(this.parentElement.children).indexOf(this) * 340
          : 0;
      },
    },
    offsetWidth: {
      configurable: true,
      get() {
        return this.parentElement?.id === "potli-bags-carousel" ? 300 : 0;
      },
    },
    clientWidth: {
      configurable: true,
      get() {
        return this.id === "potli-bags-carousel" ? 1000 : 0;
      },
    },
  });
  const scrolls = [];
  geometry.scrollTo = function (options) {
    scrolls.push(options);
    this.scrollLeft = options.left;
    this.dispatchEvent(new dom.window.Event("scroll"));
  };
  dom.window.matchMedia = () => ({ matches: true });
  class ResizeObserver {
    observe() {}
    disconnect() {}
  }
  for (const [name, value] of Object.entries({
    window: dom.window,
    document: dom.window.document,
    HTMLElement: dom.window.HTMLElement,
    requestAnimationFrame: requestFrame,
    cancelAnimationFrame: cancelFrame,
    ResizeObserver,
    IS_REACT_ACT_ENVIRONMENT: true,
  })) {
    originals.set(name, Object.getOwnPropertyDescriptor(global, name));
    Object.defineProperty(global, name, {
      configurable: true,
      writable: true,
      value,
    });
  }
  const Carousel = load(
    "components/home/PotliBagsCarousel.tsx",
    componentMocks,
  ).default;
  const products = Array.from({ length: count }, (_, index) => ({
    slug: `bag-${index + 1}`,
    name: `Potli bag ${index + 1}`,
    image: `/products/bag-${index + 1}.webp`,
    imageAlt: `Potli bag ${index + 1}`,
  }));
  const root = require("react-dom/client").createRoot(
    dom.window.document.getElementById("root"),
  );
  t.after(async () => {
    await React.act(async () => root.unmount());
    dom.window.close();
    for (const [name, descriptor] of originals) {
      if (descriptor) Object.defineProperty(global, name, descriptor);
      else delete global[name];
    }
  });
  await React.act(async () =>
    root.render(React.createElement(Carousel, { products })),
  );
  const flush = async () =>
    React.act(async () => {
      while (frames.size) {
        const callbacks = [...frames.values()];
        frames.clear();
        callbacks.forEach((callback) => callback(0));
      }
    });
  const click = async (selector) => {
    await React.act(async () =>
      dom.window.document.querySelector(selector).click(),
    );
    await flush();
  };
  const key = async (key) => {
    await React.act(async () =>
      dom.window.document
        .getElementById("potli-bags-carousel")
        .dispatchEvent(
          new dom.window.KeyboardEvent("keydown", {
            key,
            bubbles: true,
            cancelable: true,
          }),
        ),
    );
    await flush();
  };
  const shrink = async (length) => {
    await React.act(async () =>
      root.render(
        React.createElement(Carousel, { products: products.slice(0, length) }),
      ),
    );
    await flush();
  };
  return {
    document: dom.window.document,
    dom,
    click,
    key,
    flush,
    scrolls,
    shrink,
  };
}

test("carousel buttons, keyboard and selectors update the visible product and respect boundaries", async (t) => {
  const h = await carouselHarness(t);
  const current = () =>
    h.document
      .querySelector('button[aria-current="true"]')
      .getAttribute("aria-label");
  assert.equal(current(), "Show Potli bag 3");
  await h.click('button[aria-label="Next Potli Bag"]');
  assert.equal(current(), "Show Potli bag 4");
  await h.key("ArrowLeft");
  assert.equal(current(), "Show Potli bag 3");
  await h.click('button[aria-label="Show Potli bag 5"]');
  assert.equal(current(), "Show Potli bag 5");
  assert.equal(
    h.document.querySelector('button[aria-label="Next Potli Bag"]').disabled,
    true,
  );
  await h.key("ArrowRight");
  assert.equal(current(), "Show Potli bag 5");
  await h.click('button[aria-label="Show Potli bag 1"]');
  assert.equal(
    h.document.querySelector('button[aria-label="Previous Potli Bag"]')
      .disabled,
    true,
  );
  await h.key("ArrowLeft");
  assert.equal(current(), "Show Potli bag 1");
  assert.equal(
    h.document.querySelector('[role="status"]').textContent,
    "Potli bag 1, 1 of 5",
  );
  assert.ok(
    h.scrolls.every((options) => options.behavior === "instant"),
    "reduced-motion users should not receive animated scrolling",
  );
});

test("a single-product carousel keeps the product link and handles a broken image without dead navigation", async (t) => {
  const h = await carouselHarness(t, 1);
  assert.equal(h.document.querySelectorAll("button").length, 0);
  assert.equal(
    h.document.querySelector('[role="status"]').textContent,
    "Potli bag 1, 1 of 1",
  );
  await React.act(async () =>
    h.document
      .querySelector("img")
      .dispatchEvent(new h.dom.window.Event("error")),
  );
  const link = h.document.querySelector('a[href="/products/bag-1"]');
  assert.equal(link.textContent, "Potli bag 1");
  assert.equal(h.document.querySelectorAll("img").length, 0);
});

test("arrow keys on a focused product link do not switch the carousel away from that link", async (t) => {
  const h = await carouselHarness(t);
  const link = h.document.querySelector('a[href="/products/bag-3"]');
  await React.act(async () => link.focus());
  await h.flush();
  const scrollCount = h.scrolls.length;
  const event = new h.dom.window.KeyboardEvent("keydown", {
    key: "ArrowRight",
    bubbles: true,
    cancelable: true,
  });
  await React.act(async () => link.dispatchEvent(event));
  await h.flush();
  assert.equal(h.scrolls.length, scrollCount);
  assert.equal(h.document.activeElement, link);
  assert.equal(event.defaultPrevented, false);
  assert.equal(
    h.document
      .querySelector('button[aria-current="true"]')
      .getAttribute("aria-label"),
    "Show Potli bag 3",
  );
});

test("a refreshed shorter product list retains a valid selected product", async (t) => {
  const h = await carouselHarness(t);
  await h.click('button[aria-label="Show Potli bag 5"]');
  await h.shrink(2);
  assert.equal(
    h.document.querySelector('[role="status"]').textContent,
    "Potli bag 2, 2 of 2",
  );
  assert.equal(
    h.document
      .querySelector('button[aria-current="true"]')
      .getAttribute("aria-label"),
    "Show Potli bag 2",
  );
  assert.equal(
    h.document.querySelector('button[aria-label="Next Potli Bag"]').disabled,
    true,
  );
});
