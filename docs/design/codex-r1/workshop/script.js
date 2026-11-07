"use strict";
(() => {
  const root = document.documentElement;
  const themeButton = document.querySelector("[data-theme]");
  const learnerButton = document.querySelector("[data-learner]");
  let learner = new URLSearchParams(location.search).get("mode") === "learner";
  themeButton.addEventListener("click", () => {
    root.classList.toggle("dark");
    themeButton.textContent = root.classList.contains("dark") ? "Light theme" : "Dark theme";
  });
  const tasks = [
    {kind:"WRITE IT", title:"Name your values.", prompt:"Create a variable called price with the value 4. Create quantity with the value 3. Print their product.", code:"# Give each value a name.\n\n", hint:"Assign with =, then multiply the two names with *.", output:"12"},
    {kind:"COMPLETE IT", title:"Fill the missing piece.", prompt:"Replace the question marks with the variable name that holds the item price. The program should print 12.", code:"price = 4\nquantity = 3\ntotal = ??? * quantity\nprint(total)", hint:"Use the name you assigned on the first line.", output:"12"},
    {kind:"FIX IT", title:"One name, two spellings.", prompt:"The program uses a name that has not been defined. Find and fix it so the total prints correctly.", code:"price = 4\nquantity = 3\nprint(price * quantitty)", hint:"Compare the variable name on line 2 with the name on line 3.", output:"12"},
    {kind:"PREDICT, THEN RUN", title:"What changed?", prompt:"Write your output prediction as a comment before the last line. Then use the sample feedback to compare. This preview does not execute Python.", code:"price = 4\nprice = price + 2\n# My prediction: \nprint(price)", hint:"The second assignment replaces the old value of price.", output:"6"},
    {kind:"TRACE IT", title:"Follow the total.", prompt:"Add comments recording total after each assignment. Compare your final value with the sample output.", code:"total = 4\n# total is ...\ntotal = total + 2\n# total is ...\ntotal = total * 3\n# total is ...\nprint(total)", hint:"The values of total are 4, then 6, then 18.", output:"18"},
    {kind:"REFACTOR IT", title:"Names tell the story.", prompt:"Replace a and b with meaningful variable names. Keep the output the same.", code:"a = 4\nb = 3\nprint(a * b)", hint:"Try price and quantity. Update the names wherever they are used.", output:"12"},
    {kind:"MINI CHALLENGE", title:"Finish your receipt.", prompt:"Store a price of 4, a quantity of 3 and a delivery fee of 2. Print the item subtotal, then the grand total on a new line.", code:"# Name the values.\n\n# Calculate the subtotal.\n\n# Print the subtotal and grand total.\n", hint:"The subtotal is price * quantity. Add the delivery fee to get the grand total.", output:"12\n14"}
  ];
  let currentTask = 0;
  const editor = document.getElementById("code-editor");
  const drafts = tasks.map(task => task.code);
  const terminal = document.getElementById("terminal");
  const feedback = document.getElementById("feedback");
  const hint = document.getElementById("hint");
  const hintButton = document.getElementById("hint-button");
  const sampleButton = document.getElementById("sample-button");
  function resetFeedback() {
    if (!terminal) return;
    terminal.textContent = "Sample output will appear here.";
    feedback.textContent = "Your code stays on this page. Nothing is submitted.";
    feedback.classList.remove("sample-success");
    document.getElementById("output-state").textContent = "Ready to preview";
    hint.hidden = true;
    document.getElementById("hint-placeholder").hidden = false;
    hintButton.setAttribute("aria-expanded", "false");
  }
  function updateMode() {
    learnerButton.setAttribute("aria-pressed", String(learner));
    learnerButton.textContent = learner ? "Return to guest preview" : "Preview signed-in";
    document.getElementById("identity-note").textContent = learner ? "Signed-in design preview. Sample learner, no real account." : "Guest preview. No account is connected.";
    if (editor) {
      document.getElementById("guest-lock").hidden = learner;
      editor.disabled = !learner;
      sampleButton.disabled = !learner;
      hintButton.disabled = !learner;
      if (!learner) resetFeedback();
    } else {
      document.getElementById("mission-title").textContent = learner ? "Today's mission: make a little receipt." : "A small step, every time.";
      document.getElementById("mission-copy").textContent = learner ? "You have met variables. Now give your values a name in the Lab. Your next step is ready when you are." : "Signed-in learners get one clear next task. Preview that experience below.";
      const link = document.getElementById("mission-link");
      link.textContent = learner ? "Continue to your Lab →" : "Explore the Lab preview →";
      link.href = learner ? "lab.html?mode=learner" : "lab.html";
    }
  }
  learnerButton.addEventListener("click", () => { learner = !learner; updateMode(); });
  updateMode();
  if (!editor) return;
  editor.addEventListener("input", () => { drafts[currentTask] = editor.value; });
  document.querySelectorAll("[data-task]").forEach(button => button.addEventListener("click", () => {
    drafts[currentTask] = editor.value;
    currentTask = Number(button.dataset.task);
    const task = tasks[currentTask];
    document.querySelectorAll("[data-task]").forEach(item => item.setAttribute("aria-pressed", String(item === button)));
    document.getElementById("task-kind").textContent = String(currentTask + 1).padStart(2, "0") + " / " + task.kind;
    document.getElementById("task-title").textContent = task.title;
    document.getElementById("task-prompt").textContent = task.prompt;
    document.getElementById("expected-output").textContent = task.output;
    editor.value = drafts[currentTask];
    hint.textContent = task.hint;
    resetFeedback();
  }));
  hintButton.addEventListener("click", () => {
    hint.hidden = !hint.hidden;
    document.getElementById("hint-placeholder").hidden = !hint.hidden;
    hintButton.setAttribute("aria-expanded", String(!hint.hidden));
  });
  sampleButton.addEventListener("click", () => {
    terminal.textContent = tasks[currentTask].output;
    feedback.textContent = "Sample success state. This prepared output has not checked your code. No progress or XP is awarded.";
    feedback.classList.add("sample-success");
    document.getElementById("output-state").textContent = "Sample only";
  });
})();

