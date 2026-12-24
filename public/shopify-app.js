// The screens of Repass Connect inside the Shopify admin. Plain JavaScript on
// Shopify's own components (the s- tags), so it looks and behaves like the rest
// of the admin. Everything it shows comes from /api/shopify/app.
(() => {
  "use strict";

  const app = document.getElementById("app");
  const page = document.body.dataset.page;
  const params = new URLSearchParams(location.search);
  const shopQuery = params.get("shop") ? `?shop=${encodeURIComponent(params.get("shop"))}` : "";
  const link = (path) => `/shopify${path}${shopQuery}`;
  const SUPPORT = "hello@proviewmedia.co";

  // --------------------------------------------------------------- html

  const ENTITIES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  const escape = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ENTITIES[c]);

  class Html {
    constructor(text) {
      this.text = text;
    }
  }

  /** Builds markup with every value escaped, unless it is markup already. */
  function html(strings, ...values) {
    const show = (v) => {
      if (v instanceof Html) return v.text;
      if (Array.isArray(v)) return v.map(show).join("");
      if (v === false || v === null || v === undefined) return "";
      return escape(v);
    };
    return new Html(strings.reduce((out, s, i) => out + s + (i < values.length ? show(values[i]) : ""), ""));
  }

  const render = (target, markup) => {
    target.innerHTML = markup.text;
  };

  // ------------------------------------------------------------- server

  class RequestError extends Error {}

  async function idToken() {
    if (!window.shopify?.idToken) throw new RequestError("Open Repass Connect from your Shopify admin.");
    let timer;
    const late = new Promise((_, reject) => {
      timer = setTimeout(
        () => reject(new RequestError("Shopify didn't answer. Reload the page, or turn off your ad blocker for it.")),
        15000,
      );
    });
    try {
      return await Promise.race([window.shopify.idToken(), late]);
    } finally {
      clearTimeout(timer);
    }
  }

  async function request(path, options = {}) {
    const headers = { ...options.headers, Authorization: `Bearer ${await idToken()}` };
    let res;
    try {
      res = await fetch(path, { ...options, headers });
    } catch {
      throw new RequestError("We couldn't reach Repass Connect. Check your connection and try again.");
    }
    const data = await res.json().catch(() => null);
    if (!res.ok || !data) throw new RequestError(data?.error || "Something went wrong. Please try again.");
    return data;
  }

  const load = (fresh) => request(`/api/shopify/app${fresh ? "?fresh=1" : ""}`);
  const act = (action, body = {}) =>
    request("/api/shopify/app", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...body, action }),
    });
  const upload = (action, body) => {
    const form = new FormData();
    form.set("action", action);
    for (const [key, value] of Object.entries(body)) form.set(key, value);
    return request("/api/shopify/app", { method: "POST", body: form });
  };

  // -------------------------------------------------------------- pieces

  const toast = (message, isError) => window.shopify?.toast?.show(message, isError ? { isError: true } : undefined);
  const field = (name, root = app) => root.querySelector(`[name="${name}"]`);
  const value = (name, root) => (field(name, root)?.value ?? "").trim();
  const plural = (n, one, many) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

  function showProblem(message) {
    const banner = document.getElementById("problem");
    if (!banner) return toast(message, true);
    banner.textContent = message;
    banner.hidden = !message;
    if (message) banner.scrollIntoView({ block: "nearest" });
  }

  const problemBanner = html`<s-banner id="problem" tone="critical" hidden></s-banner>`;

  /** Runs one action from a button: shows it's busy, then the result or the reason it failed. */
  async function run(button, work, done) {
    if (button.loading) return;
    showProblem("");
    button.loading = true;
    try {
      const result = await work();
      if (done) toast(typeof done === "function" ? done(result) : done);
      return result;
    } catch (err) {
      if (!(err instanceof RequestError)) console.error(err);
      showProblem(err instanceof RequestError ? err.message : "Something went wrong. Please try again.");
    } finally {
      button.loading = false;
    }
  }

  const on = (id, handler) => document.getElementById(id)?.addEventListener("click", (e) => handler(e.currentTarget));

  function planBanner(state) {
    const { plan } = state;
    if (plan.paidTwice) {
      return html`<s-banner tone="warning" heading="You may be paying twice">
        You have a plan with Repass Connect and another through Shopify. Cancel one of them, or email ${SUPPORT} and we'll
        sort it out.
      </s-banner>`;
    }
    if (plan.live) return "";
    if (!plan.checked) {
      return html`<s-banner tone="warning" heading="We couldn't check your plan">
        Shopify didn't answer just now. Reload the page in a minute.
      </s-banner>`;
    }
    const stopped = plan.status !== "incomplete";
    return html`<s-banner
      tone="${stopped ? "warning" : "info"}"
      heading="${stopped ? "Your plan has ended" : "Choose a plan to open your sign up page"}"
    >
      ${stopped
        ? "New customers can't sign up until you start it again. Your customers and their points are saved."
        : "You can set up your card and rewards first."}
      ${plan.url
        ? html`<s-button slot="secondary-actions" href="${plan.url}" target="_top">See plans</s-button>`
        : html` Email ${SUPPORT} to go live.`}
    </s-banner>`;
  }

  // --------------------------------------------------------------- home

  function setupScreen(state) {
    render(
      app,
      html`<s-page heading="Set up Repass Connect" inlineSize="small">
        <s-stack gap="base">
          ${problemBanner}
          <s-section heading="Start your loyalty program">
            <s-stack gap="base">
              <s-paragraph>
                Customers keep a loyalty card in Apple Wallet or Google Wallet and earn on every purchase. You can change all
                of this later.
              </s-paragraph>
              <s-text-field label="Shop name" name="name" value="${state.shopName}" maxLength="80" required></s-text-field>
              <s-text-field label="First reward" name="reward" placeholder="Free coffee" maxLength="80" required></s-text-field>
              <s-number-field
                label="Purchases needed"
                name="cost"
                value="10"
                min="1"
                max="1000"
                inputMode="numeric"
                details="Each paid order earns 1 point to start."
                required
              ></s-number-field>
              <s-stack direction="inline"><s-button id="start" variant="primary">Start program</s-button></s-stack>
            </s-stack>
          </s-section>
          <s-section heading="I already use Repass Connect">
            <s-stack gap="base">
              <s-paragraph>
                Join this store to your program. In your Repass Connect dashboard, open Settings, then Connections, and copy the
                connection code under Shopify.
              </s-paragraph>
              <s-text-field label="Connection code" name="code" autocomplete="off"></s-text-field>
              <s-stack direction="inline"><s-button id="link">Connect my program</s-button></s-stack>
            </s-stack>
          </s-section>
        </s-stack>
      </s-page>`,
    );
    const next = (done) => done && (page === "home" ? start() : location.assign(link("")));
    on("start", async (b) =>
      next(
        await run(b, () => act("setUp", { name: value("name"), reward: value("reward"), cost: Number(value("cost")) }), "Program started"),
      ),
    );
    on("link", async (b) => next(await run(b, () => act("linkExisting", { code: value("code") }), "Store connected")));
  }

  function homeScreen(state) {
    const { join, customers, rewards, program } = state;
    render(
      app,
      html`<s-page heading="${program.programName}">
        <s-stack gap="base">
          ${planBanner(state)} ${problemBanner}
          ${join
            ? html`<s-section heading="Get customers signed up">
                <s-stack direction="inline" gap="large" alignItems="center">
                  <s-box inlineSize="180px"
                    ><s-image src="${join.qr}" alt="QR code that opens your sign up page" aspectRatio="1/1"></s-image
                  ></s-box>
                  <s-stack gap="base">
                    <s-paragraph>Show this at your counter or share the link. Customers scan it and add your card.</s-paragraph>
                    <s-link href="${join.url}" target="_blank">${join.url.replace("https://", "")}</s-link>
                    <s-stack direction="inline" gap="small">
                      <s-button href="${join.qr}" download="sign-up-qr-code.png" variant="primary">Download QR code</s-button>
                      <s-button id="copy">Copy link</s-button>
                    </s-stack>
                  </s-stack>
                </s-stack>
              </s-section>`
            : ""}
          <s-section heading="Customers">
            <s-stack gap="base">
              <s-paragraph>
                ${customers.total === 0
                  ? "Nobody has joined yet."
                  : `${plural(customers.total, "customer", "customers")} in your program. ${customers.withCard.toLocaleString("en-US")} with a card.`}
              </s-paragraph>
              <s-stack direction="inline"><s-button href="${link("/customers")}">View customers</s-button></s-stack>
            </s-stack>
          </s-section>
          <s-section heading="Rewards">
            <s-stack gap="base">
              ${rewards.length
                ? html`<s-unordered-list>
                    ${rewards.map((r) => html`<s-list-item>${r.label}: ${plural(r.cost, "point", "points")}</s-list-item>`)}
                  </s-unordered-list>`
                : html`<s-paragraph>You have no rewards. Add one so customers have something to earn.</s-paragraph>`}
              <s-stack direction="inline"><s-button href="${link("/rewards")}">Edit rewards</s-button></s-stack>
            </s-stack>
          </s-section>
          <s-section heading="How customers earn">
            <s-paragraph>
              ${program.onlineOrders
                ? "Shopify POS sales and online orders both earn points."
                : "Shopify POS sales earn points. Online orders don't."}
              The order needs the same email or phone number the customer signed up with.
              <s-link href="${link("/settings")}">Change this</s-link>
            </s-paragraph>
          </s-section>
        </s-stack>
      </s-page>`,
    );
    on("copy", async () => {
      try {
        await navigator.clipboard.writeText(join.url);
        toast("Link copied");
      } catch {
        toast("Your browser blocked copying. Select the link instead.", true);
      }
    });
  }

  // ---------------------------------------------------------- customers

  function customersScreen(state) {
    const { live } = state.plan;
    let current = 0;
    let search = "";
    let list = [];
    let latest = 0;

    render(
      app,
      html`<s-page heading="Customers">
        <s-stack gap="base">
          ${planBanner(state)} ${problemBanner}
          <s-section padding="none" accessibilityLabel="Customer list">
            <s-box padding="base">
              <s-search-field
                label="Search customers"
                labelAccessibilityVisibility="exclusive"
                placeholder="Name, email or phone"
                name="search"
              ></s-search-field>
            </s-box>
            <div id="list" aria-live="polite"></div>
          </s-section>
          <s-section heading="Bring in your Shopify customers">
            <s-stack gap="base">
              <s-paragraph>
                Adds everyone in your store who has an email, starting at 0 points. They earn right away, and get their card
                when they sign up with the same email. We don't email them.
              </s-paragraph>
              <s-stack direction="inline"><s-button id="import">Import customers</s-button></s-stack>
            </s-stack>
          </s-section>
          ${live
            ? html`<s-section heading="Add a customer">
                <s-stack gap="base">
                  <s-grid gridTemplateColumns="repeat(auto-fit, minmax(220px, 1fr))" gap="base">
                    <s-text-field label="First name" name="firstName" autocomplete="off" required></s-text-field>
                    <s-text-field label="Last name" name="lastName" autocomplete="off" required></s-text-field>
                    <s-email-field label="Email" name="email" autocomplete="off" required></s-email-field>
                    <s-text-field label="Phone" name="phone" autocomplete="off" required></s-text-field>
                  </s-grid>
                  <s-paragraph>We'll email them a link to their card.</s-paragraph>
                  <s-stack direction="inline"><s-button id="add">Add customer</s-button></s-stack>
                </s-stack>
              </s-section>`
            : ""}
        </s-stack>
        <s-modal id="person" heading="Customer"></s-modal>
      </s-page>`,
    );

    const target = document.getElementById("list");
    const modal = document.getElementById("person");

    async function refresh() {
      const mine = ++latest;
      try {
        const result = await act("listCustomers", { page: current, search });
        // A slower answer to an older search must not replace a newer one.
        if (mine !== latest) return;
        list = result.customers;
        drawList(result);
      } catch (err) {
        if (mine === latest) showProblem(err.message);
      }
    }

    function drawList({ total, page: at, pageSize }) {
      if (!list.length) {
        render(
          target,
          html`<s-box padding="base"
            ><s-paragraph>${search ? "Nobody matches that search." : "Nobody has joined yet."}</s-paragraph></s-box
          >`,
        );
        return;
      }
      render(
        target,
        html`<s-table ${total > pageSize ? new Html("paginate") : ""} ${at > 0 ? new Html("hasPreviousPage") : ""}
          ${(at + 1) * pageSize < total ? new Html("hasNextPage") : ""}>
          <s-table-header-row>
            <s-table-header listSlot="primary">Name</s-table-header>
            <s-table-header listSlot="secondary">Contact</s-table-header>
            <s-table-header listSlot="labeled">Points</s-table-header>
            <s-table-header listSlot="inline">Card</s-table-header>
            <s-table-header><s-text accessibilityVisibility="exclusive">Actions</s-text></s-table-header>
          </s-table-header-row>
          <s-table-body>
            ${list.map(
              (c) => html`<s-table-row>
                <s-table-cell>${c.name}</s-table-cell>
                <s-table-cell>${c.email || c.phone || "No contact"}</s-table-cell>
                <s-table-cell>${c.points.toLocaleString("en-US")}</s-table-cell>
                <s-table-cell>${c.hasCard ? html`<s-badge tone="success">Issued</s-badge>` : html`<s-badge>Not yet</s-badge>`}</s-table-cell>
                <s-table-cell
                  ><s-button variant="tertiary" data-open="${c.id}" accessibilityLabel="Manage ${c.name}">Manage</s-button></s-table-cell
                >
              </s-table-row>`,
            )}
          </s-table-body>
        </s-table>`,
      );
      const table = target.querySelector("s-table");
      table.addEventListener("nextpage", () => (current++, refresh()));
      table.addEventListener("previouspage", () => (current--, refresh()));
    }

    function drawPerson(c, message) {
      modal.heading = c.name;
      const ready = state.rewards.filter((r) => r.cost <= c.points);
      render(
        modal,
        html`<s-stack gap="base">
          <s-banner id="person-problem" tone="critical" hidden></s-banner>
          ${message ? html`<s-banner tone="success">${message}</s-banner>` : ""}
          <s-paragraph>${[c.email, c.phone].filter(Boolean).join(", ") || "No contact details"}</s-paragraph>
          <s-heading>${plural(c.points, "point", "points")}</s-heading>
          ${live
            ? html`<s-stack direction="inline" gap="small">
                <s-button data-do="points">Add ${plural(state.program.pointsPerPurchase, "point", "points")}</s-button>
                ${ready.map((r) => html`<s-button data-do="redeem" data-reward="${r.id}">Redeem ${r.label} (${r.cost})</s-button>`)}
              </s-stack>`
            : ""}
          <s-divider></s-divider>
          <s-stack direction="inline"
            ><s-button data-do="remove" tone="critical" variant="tertiary">Remove customer</s-button></s-stack
          >
        </s-stack>`,
      );
    }

    target.addEventListener("click", (e) => {
      const button = e.target.closest("[data-open]");
      const person = button && list.find((c) => c.id === button.dataset.open);
      if (!person) return;
      modal.dataset.id = person.id;
      drawPerson(person);
      modal.showOverlay();
    });

    modal.addEventListener("click", async (e) => {
      const button = e.target.closest("[data-do]");
      const person = list.find((c) => c.id === modal.dataset.id);
      if (!button || !person || button.loading) return;
      const problem = document.getElementById("person-problem");
      problem.hidden = true;
      const { do: what, reward } = button.dataset;
      // Removing turns off the card on their phone, so it takes a second press.
      if (what === "remove" && !button.dataset.sure) {
        button.dataset.sure = "1";
        button.textContent = "Press again to remove them and turn off their card";
        return;
      }
      button.loading = true;
      try {
        if (what === "remove") {
          await act("removeCustomer", { id: person.id });
          modal.hideOverlay();
          toast("Customer removed");
        } else {
          const result = await act(what === "points" ? "givePoints" : "redeem", { id: person.id, rewardId: reward });
          person.points = result.points;
          const label = state.rewards.find((r) => r.id === reward)?.label;
          drawPerson(person, what === "points" ? "Points added." : `${label} redeemed.`);
        }
        await refresh();
      } catch (err) {
        problem.textContent = err.message;
        problem.hidden = false;
      } finally {
        button.loading = false;
      }
    });

    let typing;
    field("search").addEventListener("input", (e) => {
      clearTimeout(typing);
      const typed = e.currentTarget.value;
      typing = setTimeout(() => {
        search = typed.trim();
        current = 0;
        refresh();
      }, 300);
    });

    on("import", async (b) => {
      const done = await run(
        b,
        () => act("importCustomers"),
        (r) => (r.imported ? `${plural(r.imported, "customer", "customers")} added` : "No new customers to add"),
      );
      if (done) refresh();
    });
    on("add", async (b) => {
      const names = ["firstName", "lastName", "email", "phone"];
      const done = await run(
        b,
        () => act("addCustomer", Object.fromEntries(names.map((n) => [n, value(n)]))),
        (r) => (r.emailed ? "Customer added and emailed" : "Customer added, but the email didn't send"),
      );
      if (!done) return;
      for (const n of names) field(n).value = "";
      refresh();
    });
    refresh();
  }

  // ------------------------------------------------------------ rewards

  function rewardsScreen(state) {
    const { rewards } = state;
    const row = (r) => html`<s-section heading="${r ? r.label : "Add a reward"}">
      <s-stack gap="base">
        <s-grid gridTemplateColumns="repeat(auto-fit, minmax(220px, 1fr))" gap="base">
          <s-text-field label="Reward" name="label-${r?.id ?? "new"}" value="${r?.label}" placeholder="Free coffee" maxLength="80"></s-text-field>
          <s-number-field
            label="Points needed"
            name="cost-${r?.id ?? "new"}"
            value="${r?.cost ?? 10}"
            min="1"
            inputMode="numeric"
          ></s-number-field>
        </s-grid>
        <s-stack direction="inline" gap="small">
          <s-button data-save="${r?.id ?? "new"}" ${r ? "" : new Html('variant="primary"')}>${r ? "Save" : "Add reward"}</s-button>
          ${r ? html`<s-button data-remove="${r.id}" variant="tertiary" tone="critical">Remove</s-button>` : ""}
        </s-stack>
      </s-stack>
    </s-section>`;

    render(
      app,
      html`<s-page heading="Rewards">
        <s-stack gap="base">
          ${problemBanner}
          <s-paragraph>What customers can trade their points for. Changes show on every card right away.</s-paragraph>
          ${rewards.map(row)} ${row(null)}
        </s-stack>
      </s-page>`,
    );

    app.querySelectorAll("[data-save]").forEach((button) =>
      button.addEventListener("click", async () => {
        const id = button.dataset.save;
        const body = { id: id === "new" ? undefined : id, label: value(`label-${id}`), cost: Number(value(`cost-${id}`)) };
        if (await run(button, () => act("saveReward", body), "Reward saved")) start();
      }),
    );
    app.querySelectorAll("[data-remove]").forEach((button) =>
      button.addEventListener("click", async () => {
        if (!button.dataset.sure) {
          button.dataset.sure = "1";
          button.textContent = "Press again to remove";
          return;
        }
        if (await run(button, () => act("removeReward", { id: button.dataset.remove }), "Reward removed")) start();
      }),
    );
  }

  // --------------------------------------------------------------- card

  function cardScreen(state) {
    const { program } = state;
    render(
      app,
      html`<s-page heading="Card">
        <s-stack gap="base">
          ${problemBanner}
          <s-section heading="Design">
            <s-stack gap="base">
              <s-text-field label="Shop name" name="name" value="${program.name}" maxLength="80" required></s-text-field>
              <s-text-field label="Program name" name="programName" value="${program.programName}" maxLength="80"></s-text-field>
              <s-color-field label="Card color" name="color" value="${program.color}"></s-color-field>
              <s-select label="Show progress as" name="style">
                <s-option value="number" ${program.style === "number" ? new Html("defaultSelected selected") : ""}>Points</s-option>
                <s-option value="stamps" ${program.style === "stamps" ? new Html("defaultSelected selected") : ""}>Stamps, for rewards of ${program.maxStamps} or fewer</s-option>
              </s-select>
              ${program.logoUrl
                ? html`<s-stack direction="inline" gap="base" alignItems="center">
                    <s-box inlineSize="64px"><s-image src="${program.logoUrl}" alt="Your logo" aspectRatio="1/1"></s-image></s-box>
                    <s-checkbox label="Remove this logo" name="removeLogo"></s-checkbox>
                  </s-stack>`
                : ""}
              <s-drop-zone
                label="${program.logoUrl ? "Replace logo" : "Logo"}"
                name="logo"
                accept="image/png,image/jpeg,image/webp"
              ></s-drop-zone>
              <s-text id="logo-name"></s-text>
              <s-stack direction="inline"><s-button id="save" variant="primary">Save</s-button></s-stack>
            </s-stack>
          </s-section>
          <s-section heading="Try it on your phone">
            <s-stack gap="base">
              <s-paragraph>Makes a real card from your saved design, just for you.</s-paragraph>
              <s-stack direction="inline"><s-button id="preview">Show preview code</s-button></s-stack>
              <div id="preview-code" aria-live="polite"></div>
            </s-stack>
          </s-section>
        </s-stack>
      </s-page>`,
    );

    const logo = field("logo");
    logo.addEventListener("change", () => {
      document.getElementById("logo-name").textContent = logo.files?.[0] ? `Ready to save: ${logo.files[0].name}` : "";
    });

    on("save", async (b) => {
      const body = {
        name: value("name"),
        programName: value("programName"),
        color: value("color"),
        style: value("style") || program.style,
        removeLogo: field("removeLogo")?.checked ? "1" : "0",
      };
      const file = logo.files?.[0];
      if (file) body.logo = file;
      if (await run(b, () => upload("saveCard", body), "Card saved")) start();
    });
    on("preview", async (b) => {
      const result = await run(b, () => act("previewCard"));
      if (!result) return;
      render(
        document.getElementById("preview-code"),
        html`<s-stack gap="small">
          <s-box inlineSize="180px"
            ><s-image src="${result.qr}" alt="QR code that opens your preview card" aspectRatio="1/1"></s-image
          ></s-box>
          <s-link href="${result.url}" target="_blank">Open the preview card</s-link>
        </s-stack>`,
      );
    });
  }

  // ----------------------------------------------------------- settings

  function settingsScreen(state) {
    const { program, plan } = state;
    const planText = plan.throughShopify
      ? plan.status === "trialing"
        ? "You're in your free trial. After it, your plan is on your Shopify bill."
        : "Your plan is on your Shopify bill."
      : plan.live
        ? "Your plan is active."
        : "You don't have a plan yet.";
    render(
      app,
      html`<s-page heading="Settings">
        <s-stack gap="base">
          ${planBanner(state)} ${problemBanner}
          <s-section heading="Earning points">
            <s-stack gap="base">
              <s-number-field
                label="Points per purchase"
                name="pointsPerPurchase"
                value="${program.pointsPerPurchase}"
                min="1"
                max="1000"
                inputMode="numeric"
                details="Each paid order earns this many points, whatever its total."
              ></s-number-field>
              <s-checkbox
                label="Online orders earn points too"
                name="onlineOrders"
                details="Shopify POS sales always do."
                ${program.onlineOrders ? new Html("checked") : ""}
              ></s-checkbox>
              <s-stack direction="inline"><s-button id="save" variant="primary">Save</s-button></s-stack>
            </s-stack>
          </s-section>
          <s-section heading="Plan">
            <s-stack gap="base">
              <s-paragraph>${planText}</s-paragraph>
              ${plan.url
                ? html`<s-stack direction="inline"
                    ><s-button href="${plan.url}" target="_top">${plan.live ? "Change or cancel" : "See plans"}</s-button></s-stack
                  >`
                : ""}
            </s-stack>
          </s-section>
          <s-section heading="Help">
            <s-paragraph>
              Email <s-link href="mailto:${SUPPORT}" target="_blank">${SUPPORT}</s-link>. Read our
              <s-link href="/privacy" target="_blank">privacy policy</s-link> and
              <s-link href="/terms" target="_blank">terms</s-link>.
            </s-paragraph>
          </s-section>
        </s-stack>
      </s-page>`,
    );
    on("save", (b) =>
      run(
        b,
        () => act("saveEarning", { pointsPerPurchase: Number(value("pointsPerPurchase")), onlineOrders: field("onlineOrders").checked }),
        "Saved",
      ),
    );
  }

  // -------------------------------------------------------------- start

  const SCREENS = { home: homeScreen, customers: customersScreen, rewards: rewardsScreen, card: cardScreen, settings: settingsScreen };

  async function start() {
    try {
      // Shopify adds plan_handle when the owner comes back from picking a plan.
      const state = await load(params.has("plan_handle"));
      (state.needsSetup ? setupScreen : SCREENS[page])(state);
    } catch (err) {
      if (!(err instanceof RequestError)) console.error(err);
      render(
        app,
        html`<s-page heading="Repass Connect">
          <s-banner tone="critical" heading="This page didn't load">
            ${err instanceof RequestError ? err.message : "Something went wrong."}
            <s-button id="retry" slot="secondary-actions">Try again</s-button>
          </s-banner>
        </s-page>`,
      );
      on("retry", start);
    }
  }

  render(app, html`<s-page heading="Repass Connect"><s-section><s-spinner accessibilityLabel="Loading"></s-spinner></s-section></s-page>`);
  start();
})();
