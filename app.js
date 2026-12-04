// ==============================
// Transactions
// Owner: Elias
// ==============================

// The six expense categories (SRS Table 1)
const EXPENSE_CATEGORIES = ["Food", "Rent", "Gas", "School", "Fun", "Other"];

// Turn a dollar amount into whole cents so adding money has no rounding errors
function toCents(amount) {
  return Math.round(Number(amount) * 100);
}

class Transaction {
  constructor(id, type, amount, date, category, note) {
    this.id = String(id);
    this.type = type; // "Income" or "Expense"
    this.amount = toCents(amount) / 100; // rounded to 2 decimal places
    this.date = date; // "YYYY-MM-DD"
    this.category = type === "Income" ? "" : category; // empty for income
    this.note = note ? String(note).slice(0, 50) : ""; // optional, up to 50 characters
  }
}

class TransactionManager {
  constructor() {
    this.transactions = [];
  }

  // Add a new transaction to the list
  add(transaction) {
    // Turn plain objects (like ones loaded from localStorage) into Transactions
    const t = new Transaction(transaction.id, transaction.type, transaction.amount,
      transaction.date, transaction.category, transaction.note);

    // If the id is already used (two adds in the same millisecond), make it unique
    while (this.transactions.some((existing) => existing.id === t.id)) {
      t.id = String(Number(t.id) + 1);
    }

    this.transactions.push(t);
    return t;
  }

  // Replace an existing transaction that has the same id.
  // Only the amount, date, category, and note can change (FR-6); the id and type stay the same.
  update(id, updatedTransaction) {
    const index = this.transactions.findIndex((t) => t.id === String(id));
    if (index === -1) {
      return false;
    }

    const old = this.transactions[index];
    this.transactions[index] = new Transaction(old.id, old.type, updatedTransaction.amount,
      updatedTransaction.date, updatedTransaction.category, updatedTransaction.note);
    return true;
  }

  // Remove the transaction with the given id
  remove(id) {
    const index = this.transactions.findIndex((t) => t.id === String(id));
    if (index === -1) {
      return false;
    }

    this.transactions.splice(index, 1);
    return true;
  }

  // Return all transactions, newest date first (FR-5)
  getAll() {
    return this.transactions.slice().sort((a, b) => {
      if (a.date !== b.date) {
        return a.date < b.date ? 1 : -1;
      }
      // Same date: the one added last shows first
      return Number(b.id) - Number(a.id);
    });
  }

  // Return the total of all income transactions
  getTotalIncome() {
    let cents = 0;
    this.transactions.forEach((t) => {
      if (t.type === "Income") {
        cents += toCents(t.amount);
      }
    });
    return cents / 100;
  }

  // Return the total of all expense transactions
  getTotalSpending() {
    let cents = 0;
    this.transactions.forEach((t) => {
      if (t.type === "Expense") {
        cents += toCents(t.amount);
      }
    });
    return cents / 100;
  }

  // Return total income minus total spending
  getBalance() {
    return (toCents(this.getTotalIncome()) - toCents(this.getTotalSpending())) / 100;
  }

  // Return an object with the total spent in each category, largest total first (TC-15)
  getCategoryTotals() {
    const cents = {};
    EXPENSE_CATEGORIES.forEach((category) => {
      cents[category] = 0;
    });

    this.transactions.forEach((t) => {
      if (t.type === "Expense") {
        const category = EXPENSE_CATEGORIES.includes(t.category) ? t.category : "Other";
        cents[category] += toCents(t.amount);
      }
    });

    // Sort largest first; categories with the same total keep the order of EXPENSE_CATEGORIES
    const sorted = EXPENSE_CATEGORIES.slice().sort((a, b) => cents[b] - cents[a]);
    const totals = {};
    sorted.forEach((category) => {
      totals[category] = cents[category] / 100;
    });
    return totals;
  }
}


// ==============================
// Savings Goal
// Owner: Tai
// ==============================

class SavingsGoal {
  constructor(name, amount) {
    this.name = name;
    this.amount = amount;
  }

  // Return the balance as a percent of the goal amount (from 0 up to 100)
  
  getProgress(balance) {
    if (this.amount <= 0) {
      return 0;
    }

    const progress = (balance / this.amount) * 100;

    return Math.max(0, Math.min(100, progress));
  }

}


// ==============================
// Storage
// Owner: Ethan
// ==============================

class StorageManager {
  constructor() {
    this.transactionsKey = "nestegg_transactions";
    this.goalKey = "nestegg_goal";
  }

  // Save the list of transactions to localStorage
  saveTransactions(transactions) {
    localStorage.setItem(this.transactionsKey, JSON.stringify(transactions));
  }

  // Load the list of transactions from localStorage
  loadTransactions() {
    const data = localStorage.getItem(this.transactionsKey);
    if (data == null) {
      return [];
    }
    return JSON.parse(data);
  }

  // Save the savings goal to localStorage
  saveGoal(goal) {
    localStorage.setItem(this.goalKey, JSON.stringify(goal));
  }

  // Load the savings goal from localStorage
  loadGoal() {
    const data = localStorage.getItem(this.goalKey);
    if (data == null) {
      return null;
    }
    return JSON.parse(data);
  }
}


// ==============================
// User Interface
// Owner: Gabriel
// ==============================

class UIController {
  // Keep the managers and start with no goal and nothing being edited
  constructor(transactionManager, storageManager) {
    this.transactionManager = transactionManager;
    this.storageManager = storageManager;
    this.goal = null;
    this.editingId = null; // id of the transaction being edited, or null when adding
  }

  // Load saved data, set up event listeners, and draw the page
  init() {
    // Load saved transactions (FR-15)
    const savedTransactions = this.storageManager.loadTransactions();
    savedTransactions.forEach((t) => {
      this.transactionManager.add(t);
    });

    // Load the saved goal and put it back in the goal form
    const savedGoal = this.storageManager.loadGoal();
    if (savedGoal != null) {
      this.goal = new SavingsGoal(savedGoal.name, savedGoal.amount);
      document.getElementById("goal-name").value = this.goal.name;
      document.getElementById("goal-amount").value = this.goal.amount;
    }

    // preventDefault stops the page from reloading if the button is inside a <form>
    document.getElementById("add-btn").addEventListener("click", (event) => {
      event.preventDefault();
      this.handleAdd();
    });

    // Cancel stops editing and doesn't change anything
    document.getElementById("cancel-btn").addEventListener("click", (event) => {
      event.preventDefault();
      this.resetForm();
    });

    document.getElementById("save-goal-btn").addEventListener("click", (event) => {
      event.preventDefault();
      this.handleSaveGoal();
    });

    // Income has no category, so turn the category box off when Income is picked
    document.getElementById("type-expense").addEventListener("change", () => this.updateCategoryField());
    document.getElementById("type-income").addEventListener("change", () => this.updateCategoryField());

    this.resetForm();
    this.render();
  }

  // Read the form and add a new transaction.
  // If we're editing, save the changes to that transaction instead.
  handleAdd() {
    if (!this.validateInputs()) {
      return;
    }

    const data = {
      id: String(Date.now()),
      type: this.getType(),
      amount: Number(document.getElementById("amount").value),
      date: document.getElementById("date").value,
      category: document.getElementById("category").value,
      note: document.getElementById("note").value.trim(),
    };

    if (this.editingId == null) {
      this.transactionManager.add(data);
    } else {
      this.transactionManager.update(this.editingId, data);
    }

    this.storageManager.saveTransactions(this.transactionManager.getAll());
    this.resetForm();
    this.render();
  }

  // Put a transaction into the form so the user can change it (FR-6)
  handleEdit(id) {
    const t = this.transactionManager.getAll().find((item) => item.id === id);
    if (!t) {
      return;
    }

    this.resetForm();
    this.editingId = id;

    document.getElementById("type-income").checked = t.type === "Income";
    document.getElementById("type-expense").checked = t.type === "Expense";
    document.getElementById("amount").value = t.amount.toFixed(2);
    document.getElementById("date").value = t.date;
    this.updateCategoryField();
    document.getElementById("category").value = t.category;
    document.getElementById("note").value = t.note;

    // The type can't be changed when editing (FR-6)
    document.getElementById("type-income").disabled = true;
    document.getElementById("type-expense").disabled = true;

    document.getElementById("add-btn").textContent = "Save";
    document.getElementById("cancel-btn").hidden = false;
    document.getElementById("amount").focus();
  }

  // Clear the form so it's ready for the next transaction (also stops editing)
  resetForm() {
    this.editingId = null;
    document.getElementById("add-btn").textContent = "Add";
    document.getElementById("cancel-btn").hidden = true;
    document.getElementById("type-income").disabled = false;
    document.getElementById("type-expense").disabled = false;

    this.clearErrors(["amount", "date", "category"]);
    document.getElementById("type-expense").checked = true;
    document.getElementById("amount").value = "";
    document.getElementById("date").value = this.getToday(); // date starts as today
    document.getElementById("category").value = "";
    document.getElementById("note").value = "";
    this.updateCategoryField();
  }

  // Turn the category box off for income and on for expenses
  updateCategoryField() {
    const category = document.getElementById("category");
    if (this.getType() === "Income") {
      category.value = "";
      category.disabled = true;
      this.clearErrors(["category"]);
    } else {
      category.disabled = false;
    }
  }

  // Ask "Are you sure?" and then delete the transaction (FR-7)
  handleDelete(id) {
    if (!confirm("Are you sure?")) {
      return;
    }

    this.transactionManager.remove(id);

    // If we were editing this one, stop editing it
    if (this.editingId === id) {
      this.resetForm();
    }

    this.storageManager.saveTransactions(this.transactionManager.getAll());
    this.render();
  }

  // Read the goal form and save the savings goal. A new goal replaces the old one (FR-11, FR-13)
  handleSaveGoal() {
    this.clearErrors(["goal-name", "goal-amount"]);
    let isValid = true;

    const name = document.getElementById("goal-name").value.trim();
    if (name === "") {
      this.showError("goal-name", "Please enter a goal name");
      isValid = false;
    } else if (name.length > 30) {
      this.showError("goal-name", "Goal name can be up to 30 characters");
      isValid = false;
    }

    const amountText = document.getElementById("goal-amount").value.trim();
    const amount = Number(amountText);

    if (amountText === "" || !Number.isFinite(amount) || amount <= 0) {
      this.showError("goal-amount", "Goal amount must be greater than 0");
      isValid = false;
    } else if (
      amountText.includes(".") &&
      amountText.split(".")[1].length > 2
    ) {
      this.showError("goal-amount", "Goal amount can only have 2 decimal places");
      isValid = false;
    }

    // Stop if any input is invalid
    if (!isValid) {
      return;
    }

    this.goal = new SavingsGoal(name, amount);
    this.storageManager.saveGoal(this.goal);
    this.render();
  }

  // Check that the form inputs are filled in correctly (FR-3, FR-4)
  validateInputs() {
    this.clearErrors(["amount", "date", "category"]);
    let isValid = true;

    const amountText = document.getElementById("amount").value.trim();
    const amount = Number(amountText);
    if (amountText === "") {
      this.showError("amount", "Please enter an amount");
      isValid = false;
    } else if (isNaN(amount)) {
      this.showError("amount", "Amount must be a number");
      isValid = false;
    } else if (amount <= 0) {
      this.showError("amount", "Amount must be greater than 0");
      isValid = false;
    } else if (amountText.includes(".") && amountText.split(".")[1].length > 2) {
      this.showError("amount", "Amount can only have 2 decimal places");
      isValid = false;
    }

    if (document.getElementById("date").value === "") {
      this.showError("date", "Please pick a date");
      isValid = false;
    }

    // Only expenses need a category
    if (this.getType() === "Expense" && document.getElementById("category").value === "") {
      this.showError("category", "Please pick a category");
      isValid = false;
    }

    return isValid;
  }

  // Show an error message under the field that has the problem
  showError(field, message) {
    const input = document.getElementById(field);
    input.classList.add("input-error");

    const error = document.createElement("p");
    error.id = field + "-error";
    error.className = "error-message";
    error.textContent = message;
    input.after(error);
  }

  // Remove the error messages and red boxes from these fields
  clearErrors(fields) {
    fields.forEach((field) => {
      document.getElementById(field).classList.remove("input-error");
      const error = document.getElementById(field + "-error");
      if (error) {
        error.remove();
      }
    });
  }

  // Return "Income" or "Expense" depending on which radio button is picked
  getType() {
    return document.getElementById("type-income").checked ? "Income" : "Expense";
  }

  // Redraw the summary, list, goal, and category totals
  render() {
    this.renderSummary();
    this.renderList();
    this.renderCategories();
    this.renderGoal();
  }

  // Show the savings goal progress bar and percent (FR-12)
  renderGoal() {
    const bar = document.getElementById("goal-progress-bar");
    const text = document.getElementById("goal-progress-text");

    if (this.goal == null) {
      bar.style.width = "0%";
      text.textContent = "No savings goal yet";
      return;
    }

    // Round down so it doesn't say 100% before you actually get there
    const percent = Math.floor(this.goal.getProgress(this.transactionManager.getBalance()));
    bar.style.width = percent + "%";
    text.textContent = percent + "% of " + this.formatMoney(this.goal.amount);
  }

  // Show every transaction in the table, newest first (FR-5)
  renderList() {
    const rows = document.getElementById("transaction-rows");
    rows.innerHTML = "";

    const transactions = this.transactionManager.getAll();
    if (transactions.length === 0) {
      rows.innerHTML = '<tr><td colspan="6">No transactions yet</td></tr>';
      return;
    }

    transactions.forEach((t) => {
      const row = document.createElement("tr");
      this.addCell(row, this.formatDate(t.date));
      this.addCell(row, t.type);
      this.addCell(row, t.category || "-");

      // Income is green and expenses are red (done in style.css)
      const amountCell = this.addCell(row, this.formatMoney(t.amount));
      amountCell.className = t.type === "Income" ? "income" : "expense";

      this.addCell(row, t.note);

      const buttonCell = document.createElement("td");
      const editBtn = document.createElement("button");
      editBtn.textContent = "Edit";
      editBtn.addEventListener("click", () => this.handleEdit(t.id));
      buttonCell.appendChild(editBtn);

      const deleteBtn = document.createElement("button");
      deleteBtn.textContent = "Delete";
      deleteBtn.addEventListener("click", () => this.handleDelete(t.id));
      buttonCell.appendChild(deleteBtn);
      row.appendChild(buttonCell);

      rows.appendChild(row);
    });
  }

  // Add a cell with some text to a table row and return the cell
  addCell(row, text) {
    const cell = document.createElement("td");
    cell.textContent = text;
    row.appendChild(cell);
    return cell;
  }

  // Show the balance, total income, and total spending (FR-8)
  renderSummary() {
    document.getElementById("balance").textContent = this.formatMoney(this.transactionManager.getBalance());
    document.getElementById("total-income").textContent = this.formatMoney(this.transactionManager.getTotalIncome());
    document.getElementById("total-spending").textContent = this.formatMoney(this.transactionManager.getTotalSpending());
  }

  // Show how much was spent in each category, even the ones at $0.00 (FR-9)
  renderCategories() {
    const list = document.getElementById("category-totals");
    list.innerHTML = "";

    const totals = this.transactionManager.getCategoryTotals();
    for (const category in totals) {
      const item = document.createElement("li");

      const name = document.createElement("span");
      name.textContent = category;

      const amount = document.createElement("span");
      amount.textContent = this.formatMoney(totals[category]);

      item.appendChild(name);
      item.appendChild(amount);
      list.appendChild(item);
    }
  }

  // Turn a number into a money string like $1,200.00 or -$5.00
  formatMoney(amount) {
    const text = "$" + Math.abs(amount).toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    return amount < 0 ? "-" + text : text;
  }

  // Turn "2026-10-30" into "10/30/2026"
  formatDate(date) {
    const parts = date.split("-");
    return parts[1] + "/" + parts[2] + "/" + parts[0];
  }

  // Return today's date as "YYYY-MM-DD" (uses local time, not UTC)
  getToday() {
    const today = new Date();
    const month = String(today.getMonth() + 1).padStart(2, "0");
    const day = String(today.getDate()).padStart(2, "0");
    return today.getFullYear() + "-" + month + "-" + day;
  }
}


// ==============================
// Start the app
// ==============================

const app = new UIController(new TransactionManager(), new StorageManager());
app.init();
