/* Home Service Booking System - front-end prototype.
   localStorage stands in for the MySQL database, and payment is simulated. */

const DB_KEY = "hsbs_db_v1";
const SESSION_KEY = "hsbs_user";

/* ---------- Data layer ---------- */
function seed() {
  const services = [
    ["Plumbing", "Tap and pipe repair", 300],
    ["Electrical Repairs", "Wiring and switch repair", 500],
    ["AC Servicing", "AC cleaning and gas check", 700],
    ["Cleaning", "Full home cleaning", 1200],
    ["Carpentry", "Furniture and door repair", 450],
    ["Painting", "Single room painting", 2500],
    ["Appliance Repair", "Washing machine or fridge repair", 600]
  ].map(([category, name, price], i) => ({ id: i + 1, category, name, price, active: true }));

  const user = (id, name, email, password, role, extra = {}) =>
    ({ id, name, email, password, role, phone: "9000000000", active: true, ...extra });

  return {
    users: [
      user(1, "Admin", "admin@demo.com", hash("admin123"), "admin"),
      user(2, "Ravi Kumar", "provider@demo.com", hash("provider123"), "provider",
           { category: "Electrical Repairs", available: true }),
      user(3, "Suresh", "plumber@demo.com", hash("provider123"), "provider",
           { category: "Plumbing", available: true }),
      user(4, "Priya", "customer@demo.com", hash("customer123"), "customer")
    ],
    services,
    bookings: [],
    payments: []
  };
}

// Demo-only hash. A real system must hash with bcrypt on the server.
function hash(text) {
  let h = 5381;
  for (const ch of text) h = ((h * 33) ^ ch.charCodeAt(0)) >>> 0;
  return h.toString(16);
}

function load() {
  try {
    return JSON.parse(localStorage.getItem(DB_KEY)) || seed();
  } catch {
    return seed();
  }
}

let db = load();
let currentUserId = Number(localStorage.getItem(SESSION_KEY)) || null;
let view = "services";
let selectedService = null;
let search = "";

const save = () => localStorage.setItem(DB_KEY, JSON.stringify(db));
const me = () => db.users.find(u => u.id === currentUserId && u.active);
const byId = (list, id) => list.find(item => item.id === Number(id));
const nextId = list => list.reduce((max, item) => Math.max(max, item.id), 0) + 1;
const paymentOf = bookingId => db.payments.find(p => p.bookingId === bookingId);
const isPaid = bookingId => ["Successful", "Cash Collected"].includes(paymentOf(bookingId)?.status);

/* ---------- Helpers ---------- */
const $ = selector => document.querySelector(selector);

// Escape user input before inserting it into HTML (prevents XSS).
const esc = value => String(value ?? "").replace(/[&<>"']/g,
  c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function toast(message) {
  const box = $("#toast");
  box.textContent = message;
  box.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => box.classList.remove("show"), 2500);
}

const badge = status => `<span class="badge ${status.replace(/ /g, "-")}">${status}</span>`;
const button = (action, id, label, style = "") =>
  `<button type="button" class="${style}" data-action="${action}" data-id="${id}">${label}</button>`;
const table = (heads, rows) => `
  <div class="table-wrap"><table>
    <tr>${heads.map(h => `<th>${h}</th>`).join("")}</tr>
    ${rows.join("") || `<tr><td colspan="${heads.length}">No records yet.</td></tr>`}
  </table></div>`;

/* ---------- Rendering ---------- */
const MENUS = {
  guest: [["services", "Services"], ["login", "Login"], ["register", "Register"]],
  customer: [["services", "Services"], ["bookings", "My Bookings"]],
  provider: [["jobs", "My Requests"]],
  admin: [["adminBookings", "Bookings"], ["adminServices", "Services"],
          ["adminUsers", "Users"], ["adminPayments", "Payments"]]
};

function render() {
  const user = me();
  const menu = MENUS[user ? user.role : "guest"];
  // Role-based access: only views in this role's menu (or booking form) can open.
  const allowed = menu.map(m => m[0]);
  if (!user || user.role === "customer") allowed.push("book");
  if (!allowed.includes(view)) view = allowed[0];

  $("#nav").innerHTML =
    menu.map(([v, label]) =>
      `<button type="button" data-view="${v}" class="${v === view ? "active" : ""}">${label}</button>`).join("") +
    (user ? `<span>${esc(user.name)}</span>${button("logout", 0, "Logout")}` : "");

  $("#app").innerHTML = VIEWS[view]();
}

function serviceCards() {
  const list = db.services.filter(s =>
    s.active && `${s.category} ${s.name}`.toLowerCase().includes(search.toLowerCase()));
  return list.map(s => `
    <div class="card">
      <h3>${esc(s.category)}</h3>
      <p class="muted">${esc(s.name)}</p>
      <p class="price">₹${s.price}</p>
      ${button("choose", s.id, "Book Now")}
    </div>`).join("") || "<p>No services found.</p>";
}

function bookingCard(b, controls) {
  const service = byId(db.services, b.serviceId);
  const customer = byId(db.users, b.customerId);
  const provider = byId(db.users, b.providerId);
  const payment = paymentOf(b.id);
  return `
    <div class="card">
      <h3>#${b.id} ${esc(service.name)}</h3>
      ${badge(b.status)}
      <p>📅 ${esc(b.date)} at ${esc(b.time)}</p>
      <p>📍 ${esc(b.address)}</p>
      <p class="muted">Customer: ${esc(customer.name)} (${esc(customer.phone)})</p>
      <p class="muted">Provider: ${provider ? esc(provider.name) : "Not assigned"}</p>
      ${b.notes ? `<p class="muted">Notes: ${esc(b.notes)}</p>` : ""}
      <p class="price">₹${b.basePrice + b.extra}
        <span class="muted">(base ₹${b.basePrice} + extra ₹${b.extra})</span></p>
      <p class="muted">${b.method} · Payment: ${payment ? payment.status : "Pending"}</p>
      <div class="actions">${controls}</div>
    </div>`;
}

const cardGrid = (list, controls) => list.length
  ? `<div class="grid">${[...list].reverse().map(b => bookingCard(b, controls(b))).join("")}</div>`
  : `<p class="card">No bookings yet.</p>`;

const VIEWS = {
  services: () => `
    <h2>Our Services</h2>
    <p><input id="search" placeholder="Search services..." aria-label="Search services" value="${esc(search)}"></p><br>
    <div class="grid" id="serviceList">${serviceCards()}</div>`,

  login: () => `
    <div class="card narrow">
      <h2>Login</h2>
      <form data-form="login">
        <label>Email <input name="email" type="email" required></label>
        <label>Password <input name="password" type="password" required></label>
        <button>Login</button>
      </form>
      <p class="muted">Demo: customer@demo.com / customer123<br>
      provider@demo.com / provider123<br>admin@demo.com / admin123</p>
    </div>`,

  register: () => `
    <div class="card narrow">
      <h2>Register</h2>
      <form data-form="register">
        <label>Name <input name="name" required></label>
        <label>Email <input name="email" type="email" required></label>
        <label>Phone <input name="phone" pattern="[0-9]{10}" title="10 digit number" required></label>
        <label>Password <input name="password" type="password" minlength="6" required></label>
        <label>Register as
          <select name="role">
            <option value="customer">Customer</option>
            <option value="provider">Service Provider</option>
          </select></label>
        <label>Skill (providers only)
          <select name="category">
            ${[...new Set(db.services.map(s => s.category))].map(c => `<option>${esc(c)}</option>`).join("")}
          </select></label>
        <button>Create Account</button>
      </form>
    </div>`,

  book: () => {
    const s = byId(db.services, selectedService);
    if (!s) return "<p>Please choose a service first.</p>";
    const d = new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return `
      <div class="card narrow">
        <h2>Book: ${esc(s.name)}</h2>
        <p class="price">Estimated price: ₹${s.price}</p>
        <form data-form="book">
          <label>Date <input name="date" type="date" min="${d.toISOString().slice(0, 10)}" required></label>
          <label>Time <input name="time" type="time" required></label>
          <label>Address <textarea name="address" rows="2" required></textarea></label>
          <label>Notes <textarea name="notes" rows="2"></textarea></label>
          <label>Payment method
            <select name="method"><option>Online Payment</option><option>Cash on Service</option></select></label>
          <button>Submit Booking</button>
        </form>
      </div>`;
  },

  bookings: () => `<h2>My Bookings</h2>` + cardGrid(
    db.bookings.filter(b => b.customerId === currentUserId),
    b => {
      let html = "";
      if (b.method === "Online Payment" && !isPaid(b.id) &&
          ["Accepted", "In Progress", "Completed"].includes(b.status)) {
        html += button("payOk", b.id, "Pay (success)") + button("payFail", b.id, "Simulate failure", "secondary");
      }
      if (["Pending Assignment", "Assigned", "Accepted", "Rejected"].includes(b.status) && !isPaid(b.id)) {
        html += button("cancel", b.id, "Cancel", "danger");
      }
      return html;
    }),

  jobs: () => `
    <h2>Assigned Requests</h2>
    <div class="actions">
      <span>Availability: <b>${me().available ? "Available" : "Unavailable"}</b></span>
      ${button("toggleAvailable", currentUserId, "Change", "secondary")}
    </div><br>` + cardGrid(
    db.bookings.filter(b => b.providerId === currentUserId),
    b => {
      if (b.status === "Assigned") return button("accept", b.id, "Accept") + button("reject", b.id, "Reject", "danger");
      if (b.status === "Accepted") return button("start", b.id, "Start Service");
      if (b.status === "In Progress") return button("complete", b.id, "Mark Completed");
      if (b.status === "Completed" && b.method === "Cash on Service" && !isPaid(b.id))
        return button("cash", b.id, "Cash Collected");
      return "";
    }),

  adminBookings: () => `<h2>All Bookings</h2>` + cardGrid(db.bookings, b => {
    if (!["Pending Assignment", "Rejected"].includes(b.status)) return "";
    const category = byId(db.services, b.serviceId).category;
    const providers = db.users.filter(u =>
      u.role === "provider" && u.active && u.available && u.category === category &&
      !db.bookings.some(x => x.id !== b.id && x.providerId === u.id && x.date === b.date &&
        x.time === b.time && ["Assigned", "Accepted", "In Progress"].includes(x.status)));
    const assign = providers.length
      ? `<select id="provider-${b.id}" aria-label="Provider">
           ${providers.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join("")}
         </select>
         <input id="extra-${b.id}" type="number" min="0" value="${b.extra}" aria-label="Extra charges in rupees">
         ${button("assign", b.id, "Assign")}`
      : `<span class="muted">No free ${esc(category)} provider.</span>`;
    return assign + button("cancel", b.id, "Cancel", "danger");
  }),

  adminServices: () => `
    <section class="card">
      <h2>Add Service</h2>
      <form data-form="service">
        <label>Category <input name="category" required></label>
        <label>Service name <input name="name" required></label>
        <label>Base price (₹) <input name="price" type="number" min="1" required></label>
        <button>Add</button>
      </form>
    </section>` + table(["Category", "Service", "Price", "Status", "Actions"],
    db.services.map(s => `<tr>
      <td>${esc(s.category)}</td><td>${esc(s.name)}</td><td>₹${s.price}</td>
      <td>${s.active ? "Active" : "Hidden"}</td>
      <td>${button("price", s.id, "Edit price", "secondary")}
          ${button("toggleService", s.id, s.active ? "Hide" : "Show", "secondary")}</td></tr>`)),

  adminUsers: () => `<h2>Users</h2>` + table(["Name", "Email", "Role", "Status", "Action"],
    db.users.filter(u => u.role !== "admin").map(u => `<tr>
      <td>${esc(u.name)}</td><td>${esc(u.email)}</td>
      <td>${u.role}${u.category ? " · " + esc(u.category) : ""}</td>
      <td>${u.active ? "Active" : "Blocked"}</td>
      <td>${button("toggleUser", u.id, u.active ? "Block" : "Unblock", "secondary")}</td></tr>`)),

  adminPayments: () => `<h2>Payment Records</h2>` + table(
    ["Payment", "Booking", "Amount", "Method", "Status", "Updated"],
    db.payments.map(p => `<tr><td>#${p.id}</td><td>#${p.bookingId}</td><td>₹${p.amount}</td>
      <td>${p.method}</td><td>${p.status}</td><td>${p.at}</td></tr>`))
};

/* ---------- Actions ---------- */
function recordPayment(booking, status) {
  let payment = paymentOf(booking.id);
  if (!payment) {
    payment = { id: nextId(db.payments), bookingId: booking.id };
    db.payments.push(payment);
  }
  Object.assign(payment, {
    amount: booking.basePrice + booking.extra,
    method: booking.method,
    status,
    at: new Date().toLocaleString("en-IN")
  });
}

function setStatus(id, status) {
  byId(db.bookings, id).status = status;
  toast(`Booking #${id}: ${status}`);
}

const ACTIONS = {
  logout() {
    currentUserId = null;
    localStorage.removeItem(SESSION_KEY);
    view = "services";
  },
  choose(id) {
    if (!me()) { view = "login"; toast("Please login to book a service."); return; }
    selectedService = id;
    view = "book";
  },
  cancel(id) { if (confirm("Cancel this booking?")) setStatus(id, "Cancelled"); },
  accept: id => setStatus(id, "Accepted"),
  reject: id => setStatus(id, "Rejected"),
  start: id => setStatus(id, "In Progress"),
  complete: id => setStatus(id, "Completed"),
  assign(id) {
    const booking = byId(db.bookings, id);
    booking.providerId = Number($(`#provider-${id}`).value);
    booking.extra = Math.max(0, Number($(`#extra-${id}`).value) || 0);
    setStatus(id, "Assigned");
  },
  payOk(id) { recordPayment(byId(db.bookings, id), "Successful"); toast("Payment successful (demo)."); },
  payFail(id) { recordPayment(byId(db.bookings, id), "Failed"); toast("Payment failed. Try again."); },
  cash(id) { recordPayment(byId(db.bookings, id), "Cash Collected"); toast("Cash payment recorded."); },
  toggleAvailable() { me().available = !me().available; },
  toggleService(id) { const s = byId(db.services, id); s.active = !s.active; },
  toggleUser(id) { const u = byId(db.users, id); u.active = !u.active; },
  price(id) {
    const s = byId(db.services, id);
    const value = Number(prompt(`New price for ${s.name}`, s.price));
    if (value > 0) s.price = value;
  }
};

/* ---------- Form handlers ---------- */
const FORMS = {
  login({ email, password }) {
    const user = db.users.find(u => u.email === email.trim().toLowerCase() && u.password === hash(password));
    if (!user) return toast("Invalid email or password.");
    if (!user.active) return toast("This account is blocked.");
    currentUserId = user.id;
    localStorage.setItem(SESSION_KEY, user.id);
    view = ""; // render() picks the first page for this role
    toast(`Welcome, ${user.name}!`);
  },
  register(data) {
    const email = data.email.trim().toLowerCase();
    if (!data.name.trim()) return toast("Name is required.");
    if (db.users.some(u => u.email === email)) return toast("Email already registered.");
    const role = data.role === "provider" ? "provider" : "customer";
    db.users.push({
      id: nextId(db.users), name: data.name.trim(), email, phone: data.phone,
      password: hash(data.password), role, active: true,
      ...(role === "provider" && { category: data.category, available: true })
    });
    view = "login";
    toast("Account created. Please login.");
  },
  book(data) {
    if (!data.address.trim()) return toast("Address is required.");
    if (new Date(`${data.date}T${data.time}`) <= new Date()) return toast("Choose a future date and time.");
    const service = byId(db.services, selectedService);
    db.bookings.push({
      id: nextId(db.bookings), customerId: currentUserId, serviceId: service.id,
      providerId: null, date: data.date, time: data.time, address: data.address.trim(),
      notes: data.notes.trim(), method: data.method, basePrice: service.price,
      extra: 0, status: "Pending Assignment"
    });
    view = "bookings";
    toast("Booking created successfully.");
  },
  service(data) {
    if (!data.category.trim() || !data.name.trim()) return toast("Fill in all fields.");
    db.services.push({
      id: nextId(db.services), category: data.category.trim(), name: data.name.trim(),
      price: Number(data.price), active: true
    });
    toast("Service added.");
  }
};

/* ---------- Events ---------- */
document.addEventListener("click", event => {
  const target = event.target.closest("[data-view], [data-action]");
  if (!target) return;
  if (target.dataset.view) view = target.dataset.view;
  else ACTIONS[target.dataset.action](Number(target.dataset.id));
  save();
  render();
});

document.addEventListener("submit", event => {
  event.preventDefault();
  const form = event.target;
  const before = JSON.stringify(db) + view;
  FORMS[form.dataset.form](Object.fromEntries(new FormData(form)));
  // Keep the typed values on screen if validation failed.
  if (before !== JSON.stringify(db) + view) {
    save();
    render();
  }
});

document.addEventListener("input", event => {
  if (event.target.id !== "search") return;
  search = event.target.value;
  $("#serviceList").innerHTML = serviceCards();
});

save();
render();
