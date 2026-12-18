// Offline prototype. All changes live only until reload.
const $ = (s) => document.querySelector(s);
const icon = (id) => '<svg aria-hidden="true"><use href="#' + id + '"/></svg>';
const stores = [
  [
    "Koi Cards",
    "#ff7643",
    "M4 17Q13 8 24 9L32 3 30 14 37 22 25 20Q12 30 4 17ZM9 16a2 2 0 1 0 4 0 2 2 0 1 0-4 0M12 25Q24 34 34 24 27 40 12 25",
  ],
  ["Mint Circuit", "#7ce3ad", "M5 32V8h6l9 11 9-11h6v24h-7V19l-8 10-8-10v13z"],
  [
    "Moonlit TCG",
    "#c8acff",
    "M25 4A16 16 0 1 0 36 26 15 15 0 0 1 25 4M29 6l2 6 6 2-6 2-2 6-2-6-6-2 6-2z",
  ],
  ["Rare Signal", "#fada4d", "M21 3 5 24h12l-2 14 20-23H23l4-12z"],
  [
    "Blue Shift",
    "#81bdff",
    "M1 23Q10 1 26 9L21 15Q33 10 38 20L32 19Q30 35 9 32 20 28 20 22L10 26 14 19Z",
  ],
  [
    "Petal Vault",
    "#ffb2c5",
    "M20 16C4 -13 -10 26 16 20 -12 36 26 50 20 24 36 52 50 14 24 20 52 4 14 -10 20 16",
  ],
  [
    "Peak Rarity",
    "#eae6d6",
    "M1 31 16 5l5 8 4-5 14 23H27L16 15 7 31ZM12 31l5-9 6 9z",
  ],
];
const lots = [
  {
    name: "Charizard ex",
    num: "199",
    set: "Scarlet & Violet—151",
    currency: "LKR",
    price: 18500,
    step: 500,
    bids: 12,
    left: 847,
    tint: "#edb38c",
  },
  {
    name: "Blastoise ex",
    num: "200",
    set: "Scarlet & Violet—151",
    currency: "JPY",
    price: 9200,
    step: 200,
    bids: 8,
    left: 1632,
    tint: "#abcfee",
  },
  {
    name: "Venusaur ex",
    num: "198",
    set: "Scarlet & Violet—151",
    currency: "LKR",
    price: 12000,
    step: 250,
    bids: 19,
    left: 3839,
    tint: "#b7dcc1",
  },
  {
    name: "Umbreon VMAX",
    num: "215",
    set: "Evolving Skies",
    currency: "SGD",
    price: 85,
    step: 2,
    bids: 5,
    left: 8543,
    tint: "#c5b9e9",
  },
];
const start = Date.now();
const watched = new Set(),
  leading = new Set();
let signed = false,
  applied = false,
  alerts = true,
  paused = false;
const avatar = (i) =>
  '<span class="avatar" style="--logo:' +
  stores[i][1] +
  '"><svg viewBox="0 0 40 40"><path fill-rule="evenodd" d="' +
  stores[i][2] +
  '"/></svg></span>';
const storeBtn = (i) =>
  '<button data-vendor="' + i + '">' + avatar(i) + stores[i][0] + "</button>";
const art = (i) => '<span class="art c' + i + '" aria-hidden="true"></span>';
const money = (lot, amount = lot.price) =>
  lot.currency + " " + amount.toLocaleString("en-US");
const watch = (i) =>
  '<button class="watch" aria-label="Watch ' +
  lots[i].name +
  '" aria-pressed="' +
  (signed && watched.has(i)) +
  '" data-watch="' +
  i +
  '">' +
  icon("heart") +
  "</button>";
const remain = (i) =>
  Math.max(0, lots[i].left - Math.floor((Date.now() - start) / 1000));
const time = (i) =>
  remain(i) ? new Date(remain(i) * 1000).toISOString().slice(11, 19) : "Ended";
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const dialog = $("#dialog"),
  panel = $("#panel");
const actions = (label, attr) =>
  '<button class="primary" ' + attr + ">" + label + icon("arrow") + "</button>";
const rail = stores.map((_, i) => storeBtn(i)).join("");
$("#marquee").innerHTML =
  '<div class="rail">' +
  rail +
  '</div><div aria-hidden="true" class="rail">' +
  rail.replaceAll("<button", '<button tabindex="-1"') +
  "</div>";
$("#pauseBtn").onclick = function () {
  paused = !paused;
  $(".mask").classList.toggle("paused", paused);
  this.innerHTML = icon(paused ? "play" : "pause");
  this.setAttribute(
    "aria-label",
    paused ? "Resume store strip" : "Pause store strip",
  );
};
function render() {
  $("#count").textContent = (signed && watched.size) || "";
  $("#login").textContent = signed ? "Account" : "Sign in";
  $("#heroBid").textContent = money(lots[0]);
  const ids = lots.map((_, i) => i);
  if ($("#sort").value === "count")
    ids.sort((a, b) => lots[b].bids - lots[a].bids);
  $("#lots").innerHTML = ids
    .map((i) => {
      const l = lots[i];
      return (
        '<article class="lot"><div class="lotart" style="--tint:' +
        l.tint +
        '"><button class="show" data-lot="' +
        i +
        '" aria-label="View ' +
        l.name +
        '">' +
        art(i) +
        "</button>" +
        watch(i) +
        '<span class="timer" data-time="' +
        i +
        '">' +
        time(i) +
        '</span></div><button class="name" data-lot="' +
        i +
        '">' +
        l.name +
        " #" +
        l.num +
        '</button><button class="vendor" data-vendor="' +
        i +
        '">' +
        stores[i][0] +
        icon("tick") +
        '</button><div class="row"><span class="price">' +
        money(l) +
        '</span><span class="small">' +
        (signed && leading.has(i) ? "Leading" : l.bids + " bids") +
        "</span></div></article>"
      );
    })
    .join("");
}
$("#sort").onchange = render;
render();
setInterval(
  () =>
    document
      .querySelectorAll("[data-time]")
      .forEach((n) => (n.textContent = time(+n.dataset.time))),
  1000,
);

const feedback = $("#feedback");
let dismiss;
function notify(message, symbol) {
  clearTimeout(dismiss);
  feedback.hidePopover();
  feedback.innerHTML = icon(symbol) + message;
  if (symbol === "hammer") feedback.firstElementChild.classList.add("bid");
  feedback.showPopover();
  if (!motion.matches) {
    for (let i = 0; i < 10; i++) {
      const star = document.createElement("i");
      const angle = (i * Math.PI) / 5;
      star.style.cssText =
        "position:absolute;left:28px;width:6px;height:10px;background:" +
        ["#ff8025", "#b9adff", "#ffe361"][i % 3];
      feedback.append(star);
      star.animate(
        [
          { transform: "scale(.2)" },
          { opacity: 1, offset: 0.45 },
          {
            opacity: 0,
            transform:
              "translate(" +
              Math.cos(angle) * 66 +
              "px," +
              Math.sin(angle) * 55 +
              "px) rotate(170deg)",
          },
        ],
        { duration: 560, easing: "ease-out" },
      ).onfinish = () => star.remove();
    }
  }
  dismiss = setTimeout(() => feedback.hidePopover(), 2100);
}
function openPanel(title, content) {
  feedback.hidePopover();
  panel.innerHTML =
    '<h2 id="dialogTitle" tabindex="-1">' + title + "</h2>" + content;
  if (!dialog.open) dialog.showModal();
  $("#dialogTitle").focus({ preventScroll: true });
  dialog.scrollTop = 0;
}
$("#close").onclick = () => dialog.close();
dialog.onclick = (e) => {
  if (e.target === dialog) {
    const b = dialog.getBoundingClientRect();
    if (
      e.clientX < b.left ||
      e.clientX > b.right ||
      e.clientY < b.top ||
      e.clientY > b.bottom
    )
      dialog.close();
  }
};
function signIn(done) {
  if (signed) return done();
  openPanel(
    "Sign in",
    '<p>One collector account for orders, saved cards and bids. Use an email code to sign in or join.</p><p class="notice">Try the demo as Sam. No email will be sent.</p>' +
      actions("Continue as Sam", 'id="demo"'),
  );
  $("#demo").onclick = () => {
    signed = true;
    render();
    done();
  };
}
function detail(i) {
  const l = lots[i],
    next = l.price + l.step;
  const action = !remain(i)
    ? "<p>Closed</p>"
    : signed && leading.has(i)
      ? '<p class="notice">You’re leading at ' +
        money(l) +
        ".</p>" +
        actions("My bids", 'data-account="Bids"')
      : actions(
          signed ? "Bid " + money(l, next) : "Sign in to bid",
          'id="bid"',
        );
  openPanel(
    l.name + " #" + l.num,
    '<div class="detail" style="--tint:' +
      l.tint +
      '">' +
      art(i) +
      watch(i) +
      '<span class="timer" data-time="' +
      i +
      '">' +
      time(i) +
      '</span></div><button class="row" data-vendor="' +
      i +
      '">' +
      avatar(i) +
      stores[i][0] +
      icon("tick") +
      '</button><div class="row"><strong class="price">' +
      money(l) +
      "</strong>" +
      l.bids +
      " bids</div><small>" +
      l.set +
      " · Minimum increase " +
      money(l, l.step) +
      ". All bids in " +
      l.currency +
      ".</small>" +
      action,
  );
  if ($("#bid"))
    $("#bid").onclick = () =>
      signed ? confirmBid(i, next) : signIn(() => detail(i));
}
function confirmBid(i, amount) {
  const l = lots[i];
  openPanel(
    "Confirm bid",
    '<div class="row">' +
      art(i) +
      "<strong>" +
      l.name +
      " #" +
      l.num +
      "</strong>" +
      money(l, amount) +
      "</div><p>Late bids restore 30 seconds on the clock, up to 5 extra minutes. If you win, " +
      stores[i][0] +
      ' receives your verified email to arrange the handoff.</p><p class="notice">Preview only. No real bid will be placed.</p>' +
      actions("Confirm " + money(l, amount), 'id="confirm"') +
      '<button data-lot="' +
      i +
      '">Go back</button>',
  );
  $("#confirm").onclick = () => {
    if (!remain(i) || amount < l.price + l.step) return detail(i);
    if (remain(i) < 30) l.left += 30 - remain(i);
    l.price = amount;
    l.bids++;
    leading.add(i);
    render();
    detail(i);
    notify("You’re leading at " + money(l), "hammer");
  };
}
function summary(i) {
  const l = lots[i];
  return (
    '<button class="row" data-lot="' +
    i +
    '">' +
    art(i) +
    "<strong>" +
    l.name +
    "<small>" +
    stores[i][0] +
    (signed && leading.has(i) ? " • Leading" : "") +
    "</small></strong>" +
    money(l) +
    "</button>"
  );
}
function account(section) {
  signIn(() => {
    const tabs = ["Bids", "Watchlist", "Orders", "Settings"];
    let content = "";
    if (section === "Bids" || section === "Watchlist") {
      const bids = section === "Bids";
      content =
        Array.from(bids ? leading : watched)
          .map(summary)
          .join("") ||
        "<p>" +
          (bids
            ? "Your active bids will appear here."
            : "Save a card with the heart to follow its auction here.") +
          "</p>";
      content += actions("Explore auctions", "data-explore");
    } else if (section === "Orders") {
      content =
        '<button class="row" id="past">' +
        art(1) +
        '<strong>Blastoise ex #200<small>Mint Circuit • Completed</small></strong>US$42.00</button><p class="small">Only orders linked to your account appear here.</p>';
    } else {
      content =
        '<strong>Sam • Collector</strong><label><input type="checkbox" id="alerts" ' +
        (alerts ? "checked" : "") +
        ">Email me when I’m outbid</label>" +
        actions(
          applied ? "Application pending" : "Request verification",
          "data-apply",
        ) +
        '<button id="out">Sign out</button>';
    }
    openPanel(
      "My account",
      '<div class="tabs">' +
        tabs
          .map(
            (t) =>
              '<button data-account="' +
              t +
              '" class="' +
              (section === t ? "on" : "") +
              '">' +
              t +
              "</button>",
          )
          .join("") +
        '</div><div class="list">' +
        content +
        "</div>",
    );
    if ($("#alerts"))
      $("#alerts").onchange = (e) => (alerts = e.target.checked);
    if ($("#out"))
      $("#out").onclick = () => {
        signed = false;
        render();
        dialog.close();
      };
    if ($("#past"))
      $("#past").onclick = () =>
        openPanel(
          "Order R-0018",
          '<p>Mint Circuit • Completed</p><div class="row">' +
            art(1) +
            '<strong>1 × Blastoise ex</strong>US$42.00</div><strong>Order total &nbsp; US$42.00</strong><button data-account="Orders">Back to orders</button>',
        );
  });
}
function apply() {
  if (!signed) return signIn(apply);
  if (applied)
    return openPanel(
      "In review",
      "<p>Your demo application is pending. You can keep collecting while it’s reviewed.</p>" +
        actions("My settings", 'data-account="Settings"'),
    );
  openPanel(
    "Get verified",
    '<p>Apply to run a store, host auctions or both. Our team reviews each application before granting access.</p><form id="apply"><label>Access<select id="access"><option>Store vendor</option><option>Auctioneer</option><option>Both</option></select></label><label for="business">Public store name</label><input id="business" value="Sam’s Cards" required maxlength="80"><p class="small">Demo only. No information is sent.</p>' +
      actions(
        signed ? "Request verification" : "Sign in to apply",
        'type="submit"',
      ) +
      "</form>",
  );
  $("#apply").onsubmit = (e) => {
    e.preventDefault();
    applied = true;
    apply();
  };
}
function directory() {
  openPanel(
    "Verified stores",
    '<div class="list">' +
      stores
        .map(
          (_, i) =>
            '<button class="row" data-vendor="' +
            i +
            '">' +
            avatar(i) +
            "<strong>" +
            stores[i][0] +
            "</strong>" +
            icon("tick") +
            "</button>",
        )
        .join("") +
      "</div><small>Example stores for this concept.</small>",
  );
}
document.addEventListener("click", (e) => {
  const el = e.target.closest("button");
  if (!el) return;
  const d = el.dataset;
  if (el.id === "login") return account("Bids");
  if ("account" in d) return account(d.account);
  if ("lot" in d) return detail(+d.lot);
  if ("apply" in d) return apply();
  if ("stores" in d) return directory();
  if ("menu" in d)
    return openPanel(
      "Explore",
      actions("Live auctions", "data-explore") +
        "<button data-stores>Verified stores</button><button data-apply>Sell with us</button>",
    );
  if ("explore" in d) {
    dialog.close();
    return $("#auctions").scrollIntoView();
  }
  if ("vendor" in d) {
    const i = +d.vendor;
    return openPanel(
      stores[i][0],
      '<div class="row">' +
        avatar(i) +
        icon("tick") +
        " Verified store</div>" +
        (lots[i] ? summary(i) : "<p>No live auctions today.</p>") +
        '<button class="secondary" data-stores>All stores</button>',
    );
  }
  if ("watch" in d) {
    const i = +d.watch,
      wasOpen = dialog.open;
    signIn(() => {
      if (watched.has(i)) watched.delete(i);
      else watched.add(i);
      render();
      if (wasOpen) detail(i);
      else {
        dialog.close();
        $('[data-watch="' + i + '"]').focus({ preventScroll: true });
      }
      notify(
        watched.has(i)
          ? lots[i].name + " saved to watchlist"
          : "Removed from watchlist",
        "heart",
      );
    });
  }
});
// Ink strokes behind the cards. Fixed seed keeps the composition stable.
let seed = 42;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
let strokes = "";
for (let n = 0; n < 240; n++) {
  const a = random() * 360,
    x = 178 + random() * 188,
    w = random() ** 3 * 16 + 0.5;
  strokes +=
    '<path fill="' +
    (n % 5 ? "#0c0c11" : "#ff8126") +
    '" opacity="' +
    (0.12 + random() * 0.68) +
    '" transform="rotate(' +
    a +
    ' 400 340)" d="M' +
    (400 + x) +
    " 340l-" +
    random() * 160 +
    " " +
    w +
    "L" +
    (400 + x + random() * 210) +
    ' 340z"/>';
}
$(".speed").innerHTML = strokes;
const hero = $(".hero"),
  stage = $(".stage"),
  front = $(".front"),
  photo = $(".photo");
function scrollScene() {
  const progress = motion.matches
    ? 0
    : Math.max(
        0,
        Math.min(1, -hero.getBoundingClientRect().top / hero.offsetHeight),
      );
  hero.style.setProperty("--y", progress);
  const pos = photo.getBoundingClientRect().top;
  photo.style.backgroundPositionY = motion.matches
    ? "50%"
    : 40 + Math.min(1, Math.max(0, pos / innerHeight)) * 25 + "%";
}
let ticking = false;
addEventListener(
  "scroll",
  () => {
    if (!ticking)
      requestAnimationFrame(() => {
        scrollScene();
        ticking = false;
      });
    ticking = true;
  },
  { passive: true },
);
motion.addEventListener("change", scrollScene);
scrollScene();
stage.addEventListener("pointermove", (e) => {
  if (motion.matches || e.pointerType !== "mouse") return;
  const r = stage.getBoundingClientRect(),
    x = (e.clientX - r.left) / r.width,
    y = (e.clientY - r.top) / r.height;
  $(".print").style.translate = (x - 0.5) * 24 + "px " + (y - 0.5) * 16 + "px";
  front.style.setProperty("--shine", 95 - x * 110 + "%");
});
function resetFoil() {
  front.style.removeProperty("--shine");
  $(".print").style.removeProperty("translate");
}
stage.addEventListener("pointerleave", resetFoil);
motion.addEventListener("change", resetFoil);
$("#replay").onclick = () => {
  if (motion.matches) return;
  hero.classList.remove("dealing");
  void hero.offsetWidth;
  hero.classList.add("dealing");
};
const observe = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (!e.isIntersecting) continue;
    observe.unobserve(e.target);
    if (motion.matches) continue;
    const group = e.target.id === "lots" ? e.target.children : [e.target];
    Array.from(group).forEach((node, order) => {
      node.style.setProperty("--wait", 90 * order + "ms");
      node.classList.add("reveal");
    });
  }
});
document
  .querySelectorAll(".sectionhead,#lots,.sellIn>div")
  .forEach((el) => observe.observe(el));
