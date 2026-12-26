// Runs before first paint (classic script in <head>) so there's no flash of the wrong theme.
// Dark is the default; "light" is the only other choice, saved on this device.
(function () {
  try {
    if (localStorage.getItem("cards.theme") === "light") {
      document.documentElement.dataset.theme = "light";
      var m = document.querySelector('meta[name="theme-color"]');
      if (m) m.setAttribute("content", "#f4f4f2");
    }
  } catch (e) {}
})();
