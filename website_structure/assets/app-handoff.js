(function (root, doc) {
  "use strict";
  var campaignKeys = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "li_fat_id"];
  var source = new URLSearchParams(root.location.search);

  doc.querySelectorAll("a[data-app-launch]").forEach(function (link) {
    var destination;
    try { destination = new URL(link.href, root.location.href); }
    catch (error) { return; }

    campaignKeys.forEach(function (key) {
      var value = source.get(key);
      if (value) destination.searchParams.set(key, value);
    });
    link.href = destination.toString();
  });
})(window, document);
