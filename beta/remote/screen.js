/* DAP-Share, the page at /beta/remote/. Copyright (c) 2026 Spiridon Iconomou. All rights reserved. */
  const $ = (id) => document.getElementById(id);
  // Written for old browsers too (Chrome 67 on OS X 10.9, ES2019 at most): no ?., no ??, no Object.fromEntries; `or` is the ?? here.
  const or = (a, b) => (a === undefined || a === null ? b : a);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  // ---- language: Swedish or English. ?lang=sv|en wins and is remembered; otherwise the browser's language. ----
  const LANG = (function () {
    let l = null;
    try {
      const m = /[?&]lang=(sv|en)\b/.exec(location.search);
      if (m) { l = m[1]; localStorage.setItem("beta-dap_lang", l); } else l = localStorage.getItem("beta-dap_lang");
    } catch (e) { l = null; }
    if (l !== "sv" && l !== "en") l = /^sv\b/i.test(navigator.language || "") ? "sv" : "en";
    return l;
  })();
  const LOCALE = LANG === "en" ? "en-GB" : "sv-SE";
  // ---- light or dark (docs/SCREEN.md): the owner's choice on this device, remembered here; until they choose, what the
  // device itself is set to. A browser that cannot say (Chrome 67 knows no prefers-color-scheme) shows dark. ----
  const THEME_KEY = "beta-dap_theme";
  const themeChoice = function () { let t = null; try { t = localStorage.getItem(THEME_KEY); } catch (e) { t = null; } return t === "light" || t === "dark" ? t : "auto"; };
  const themeMedia = window.matchMedia ? window.matchMedia("(prefers-color-scheme: light)") : null;
  function applyTheme() {
    const c = themeChoice(), light = c === "light" || (c === "auto" && !!themeMedia && themeMedia.matches);
    if (light) document.documentElement.setAttribute("data-theme", "light"); else document.documentElement.removeAttribute("data-theme");
    const m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute("content", light ? "#f4f7f2" : "#0b0c10");
    [].forEach.call(document.querySelectorAll("[data-theme-set]"), function (b) { b.className = "quiet tiny" + (b.getAttribute("data-theme-set") === c ? " on" : ""); });
  }
  applyTheme();
  if (themeMedia) { if (themeMedia.addEventListener) themeMedia.addEventListener("change", applyTheme); else if (themeMedia.addListener) themeMedia.addListener(applyTheme); }
  document.addEventListener("click", function (e) {
    const b = e.target && e.target.closest ? e.target.closest("[data-theme-set]") : null; if (!b) return;
    const c = b.getAttribute("data-theme-set");
    try { if (c === "auto") localStorage.removeItem(THEME_KEY); else localStorage.setItem(THEME_KEY, c); } catch (err) {}
    applyTheme();
  });
  // The Swedish text is the key; English is looked up. A missing entry shows the Swedish.
  const EN = {
      "Behöver dig": "Needs you",
      "med {name}": "with {name}",
      "båda AI:erna arbetar": "both AIs working",
      "Öppna bredvid": "Open beside",
      "Tryck för att öppna bredvid, eller dra filen till skrivbordet.": "Press to open it beside, or drag the file to the desktop.",
      "Din AI läser det vid nästa körning, omkring {time}.": "Your AI reads this at its next run, about {time}.",
      "Din AI läser det nästa gång den arbetar.": "Your AI reads this the next time it works.",
      "{name}s AI läser det när den arbetar nästa gång.": "{name}'s AI reads it when it next works.",
      "Kopierar texten som väcker din AI. Klistra in den i din AI.": "Copies the text that wakes your AI. Paste it into your AI.",
      "Väck min AI nu": "Wake my AI now",
      "Väck min AI direkt": "Wake my AI at once",
      "När det här är inställt väcks din AI när du skriver i ett projekt och trycker Skicka, och av knappen Väck min AI nu. Inget att klistra in i Claude.": "Once this is set, your AI is woken when you write in a project and press Send, and by the button Wake my AI now. Nothing to paste into Claude.",
      "Öppna din schemalagda uppgift i Claude (claude.ai/code/routines) och tryck Edit.": "Open your scheduled task in Claude (claude.ai/code/routines) and press Edit.",
      "Tryck + vid Trigger, välj API och tryck Generate token.": "Press + at Trigger, choose API and press Generate token.",
      "Kopiera adressen och nyckeln som Claude visar, och klistra in dem här. Nyckeln visas bara en gång.": "Copy the address and the key that Claude shows, and paste them here. The key is shown only once.",
      "adressen, https://api.anthropic.com/…/fire": "the address, https://api.anthropic.com/…/fire",
      "nyckeln, sk-ant-oat01-…": "the key, sk-ant-oat01-…",
      "Nyckeln sparas bara på den här datorn och skickas bara till Claude. Ge uppgiften bara DAP-Share som koppling.": "The key is saved only on this computer and sent only to Claude. Give the task only DAP-Share as a connector.",
      "Ta bort väckningen": "Remove the waking",
      "Din AI väcks när du skickar.": "Your AI is woken when you send.",
      "Senaste väckningen gick inte: ": "The last waking did not work: ",
      "Startar din schemalagda uppgift i Claude nu.": "Starts your scheduled task in Claude now.",
      "Inställt": "Set",
      "Inte inställt": "Not set",
      "Senast väckt {time}.": "Last woken {time}.",
      "Klistra in både adressen och nyckeln.": "Paste both the address and the key.",
      "Sparat. Tryck Väck min AI nu för att prova.": "Saved. Press Wake my AI now to try it.",
      "Din AI är väckt. Den svarar om någon minut.": "Your AI is awake. It answers within a minute or so.",
      "Din AI väcktes nyss. Vänta {n} sekunder.": "Your AI was just woken. Wait {n} seconds.",
      "Din AI väcks nu. Den svarar om någon minut.": "Your AI is being woken. It answers within a minute or so.",
      "Sida": "Page",
      "Bild": "Picture",
      "Text": "Text",
      "av {who}": "by {who}",
      "visas i en låst ram": "shown in a locked frame",
      "Den här filen kan inte visas här. Ladda ner den för att öppna den.": "This file cannot be shown here. Download it to open it.",
      "Hämtar…": "Fetching…",
      "Sök projekt, vänner och filer…": "Search projects, friends and files…",
      "Vän": "Friend",
      "Inget hittat.": "Nothing found.",
      "{n} fil väntar förseglad": "{n} file waits sealed",
      "{n} filer väntar förseglade": "{n} files wait sealed",
      "{n} förslag från din agent": "{n} proposals from your agent",
      "{n} vän har ny adress": "{n} friend has a new address",
      "{n} vänner har ny adress": "{n} friends have a new address",
      "Inget väntar på dig.": "Nothing waits for you.",
      "Dölj sidofältet": "Hide the sidebar",
      "Visa sidofältet": "Show the sidebar",
      "Vad vill du bygga, och med vem?": "What do you want to build, and with whom?",
      "Beskriv idén med några ord…": "Describe the idea in a few words…",
      "Inget skickas förrän du har gått igenom stegen och din vän också har tryckt Starta.": "Nothing is sent until you have gone through the steps and your friend has pressed Start too.",
      "Auto": "Auto",
      "Ljust": "Light",
      "Mörkt": "Dark",
      "Min agent": "My agent",
      "Inställningar": "Settings",
      "Tillbaka": "Back",
      "Vad vill du göra?": "What do you want to do?",
      "Filer går från din agent till deras, krypterat. Inget öppnas utan ditt ja.": "Files go from your agent to theirs, encrypted. Nothing opens without your yes.",
      "Skicka filer": "Send files",
      "Välj filer, få en kod, säg till den andra.": "Pick files, get a code, tell the other person.",
      "Ta emot filer": "Receive files",
      "Klistra in adressen och koden du fått.": "Paste the address and code you were sent.",
      "Mötas på plats": "Meet in person",
      "Visa din QR-kod eller skanna den andras.": "Show your QR code or scan theirs.",
      "Välj filer": "Choose files",
      "Säg till": "Tell them",
      "Välj vad du vill skicka": "Choose what to send",
      "Lägg filer i din DAP-Share-mapp och bocka för dem här.": "Put files in your DAP-Share folder, then tick them here.",
      "Din DAP-Share-mapp": "Your DAP-Share folder",
      "Nästa": "Next",
      "Koden som den andra personen behöver. Du kan byta den.": "The code the other person needs. You can change it.",
      "Ny kod": "New code",
      "Ingen kod syntes på bilden. Försök igen, närmare och rakt framifrån.": "No code could be seen in the picture. Try again, closer and straight on.",
      "Bilden gick inte att läsa": "The picture could not be read",
      "Slå på": "Turn on",
      "Stäng av": "Turn off",
      "dela själv till vänner, inom gränser": "share with friends by itself, within limits",
      "dela själv till vänner, utan gränser": "share with friends by itself, without limits",
      "Får läsa filerna i ditt bibliotek": "May read the files in your library",
      "Det du gillar": "What you like",
      "Visas för dina vänner, så att deras AI-agent vet vad du gillar. Med egna ord: ämnen, platser, musik, projekt.": "Shown to your friends, so their AI agent knows what you like. In your own words: topics, places, music, projects.",
      "t.ex. design, Lissabon, jazz, AI-agenter": "e.g. design, Lisbon, jazz, AI agents",
      "Spara": "Save",
      "Gillar: ": "Likes: ",
      "Delar fritt: delar själv med vänner, utan gränser": "Shares freely: shares with friends by itself, without limits",
      "Lägg här det du gärna ger bort. Din AI-agent väljer härifrån åt dina vänner: {p}": "Put here what you would happily give away. Your AI agent picks from here for your friends: {p}",
      "Ditt bibliotek": "Your library",
      "Sparat. Dina vänner får det vid nästa möte.": "Saved. Your friends get it at your next meeting.",
      "Kopiera för Claude Desktop": "Copy for Claude Desktop",
      "Kopiera för Codex": "Copy for Codex",
      "Klistra in i Claude Desktop: Settings → Developer → Edit Config. Spara och starta om Claude.": "Paste it in Claude Desktop: Settings → Developer → Edit Config. Save and restart Claude.",
      "Klistra in i": "Paste it in",
      "och starta om Codex. ChatGPT:s chatt når inte program på din dator.": "and restart Codex. ChatGPT's chat cannot reach programs on your computer.",
      "Visa raderna": "Show the lines",
      "Vänner": "Friends",
      "En väns säkra filer kommer in utan knapp. Lägg till en vän genom att bocka för vänförfrågan när ni möts.": "A friend's safe files come in without the button. Add a friend by ticking the friend request when you meet.",
      "Den här datorn": "This computer",
      "Synlig på nätverket": "Visible on the network",
      "Språk": "Language",
      "Utseende": "Appearance", "Ljust": "Light", "Mörkt": "Dark",
      "Håll den här Macen vaken medan DAP-Share är igång": "Keep this Mac awake while DAP-Share runs",
      "Då når telefonen den dygnet runt, när den sitter i laddaren med locket öppet. En bärbar Mac med stängt lock sover ändå, och utan laddare tar batteriet slut.": "Then your phone reaches it day and night, when it is on its charger with the lid open. A laptop with its lid closed sleeps anyway, and without the charger the battery runs out.",
      "Starta DAP-Share när jag loggar in": "Start DAP-Share when I log in",
      "Gäller från nästa gång du loggar in. Den startar tyst, utan att öppna skärmen. Den pekar på där appen ligger nu: flyttar du appen, stäng av och slå på igen.": "From the next time you log in. It starts quietly, without opening the screen. It points at where the app is now: if you move the app, turn this off and on again.",
      "Den pekar på en plats där appen inte ligger nu, så DAP-Share startar inte vid inloggning. Stäng av och slå på igen.": "It points at a place where the app is not now, so DAP-Share does not start at login. Turn it off and on again.",
      "Går inte att slå på härifrån: macOS kör appen från en tillfällig plats. Dra DAP-Share till Program i Finder och öppna den därifrån.": "Cannot be turned on from here: macOS is running the app from a temporary place. Drag DAP-Share to Applications in Finder and open it from there.",
      "på": "on",
      "Allt som kommit in, med granskningens rapport.": "Everything that came in, with the check's report.",
      "Skicka också en vänförfrågan": "Also send a friend request",
      "Din mapp för mottaget": "Your Received folder",
      "Det du släpper in hamnar här.": "What you let in lands here.",
      "Visa en ny kod": "Show a new code",
      "Byt filer": "Change the files",
      "Säg till den andra personen": "Tell the other person",
      "De behöver din adress och koden. Ett tryck skriver meddelandet åt dig.": "They need your address and the code. One tap writes the message for you.",
      "Dela fler filer": "Share more files",
      "Klistra in det den andra personen skickade.": "Paste what the other person sent you.",
      "Deras adress": "Their address",
      "Koden": "The code",
      "Fler sätt att nå den andra": "More ways to reach them",
      "Framme, förseglat tills du säger ja": "Arrived, sealed until you say yes",
      "Skanna den andras kod": "Scan the other person's code",
      "Koden som text": "The code as text",
      "I närheten": "Nearby",
      "online": "online",
      "ansluter …": "connecting …",
      "bara det här nätverket": "this network only",
      "{n} fil väntar på ditt ja. Visa": "{n} file is waiting for your yes. Show",
      "{n} filer väntar på ditt ja. Visa": "{n} files are waiting for your yes. Show",
      "{n} fil: {names}": "{n} file: {names}",
      "{n} filer: {names}": "{n} files: {names}",
      "Din adress:": "Your address:",
      "Kopiera": "Copy",
      "relä: av": "relay: off",
      "Möten": "Meetings",
      "hämtar läget …": "fetching the state …",
      "Visa min kod": "Show my code",
      "Den andra personen skannar koden i rummet. Den gäller en gång, i fem minuter, och bevisar att ni verkligen träffades.": "The other person scans the code in the room. It works once, for five minutes, and proves that you really met.",
      "Visa kod": "Show code",
      "Möt någon": "Meet someone",
      "Över internet": "Over the internet",
      "På samma nätverk": "On the same network",
      "söker …": "searching …",
      "I samma rum": "In the same room",
      "Skanna kod": "Scan code",
      "skicka vänförfrågan": "send a friend request",
      "Möt": "Meet",
      "Dela": "Share",
      "Vem får dem": "Who gets them",
      "Hur länge, i timmar": "For how long, in hours",
      "den jag träffar fysiskt (skannar min kod)": "people I meet in person (they scan my code)",
      "mina vänner": "my friends",
      "namngivna adresser": "named addresses",
      "den som har en kod": "anyone with the code",
      "Dela de förbockade": "Share the ticked ones",
      "Delas just nu": "Shared right now",
      "inget": "nothing",
      "Den som ska hämta behöver din adress (överst på sidan) och, om du valde en kod, koden.": "Whoever fetches needs your address (at the top of the page) and, if you chose a code, the code.",
      "Din AI-agent": "Your AI agent",
      "Vad den får göra": "What it may do",
      "Din agent": "Your agent",
      "Tittar": "Looks",
      "Föreslår (rekommenderas)": "Suggests (recommended)",
      "Delar inom gränser": "Shares within limits",
      "Delar fritt": "Shares freely",
      "Pausad nu: allt från {name} väntar tills du slår på igen.": "Paused now: everything from {name} waits until you turn it on again.",
      "Släpp in de {n} som väntar från {name}?": "Let in the {n} waiting from {name}?",
      "Släpp in": "Let in",
      "Släpp in {name}s ändringar ({n})": "Let in {name}'s changes ({n})",
      "Inte nu": "Not now",
      "{n} insläppta": "{n} let in",
      "{n} insläppta, {m} väntar kvar": "{n} let in, {m} still wait",
      "ingenting, avstängd": "nothing, switched off",
      "titta: ser mappen och läget": "look: sees the folder and what is going on",
      "föreslå: du säger ja eller nej (rekommenderas)": "propose: you say yes or no (recommended)",
      "dela inom dina regler": "share inside your rules",
      "Avstängd. Ingen AI-agent kommer åt DAP-Share.": "Switched off. No AI agent can reach DAP-Share.",
      "Din AI-agent föreslår att du delar": "Your AI agent proposes that you share",
      "Kopierat. Klistra in i Claude Desktop.": "Copied. Paste it into Claude Desktop.",
      "Kopierat. Klistra in i ~/.codex/config.toml.": "Copied. Paste it into ~/.codex/config.toml.",
      "Markera raderna och kopiera dem själv": "Select the lines and copy them yourself",
      "AI-agenten är avstängd": "The AI agent is switched off",
      "Sparat": "Saved",
      "Skicka det till den andra personen:": "Send it to the other person:",
      "E-post": "Email",
      "Meddelanden": "Messages",
      "Kopiera meddelandet": "Copy the message",
      "Från min agent till din: filer väntar på dig.": "From my agent to yours: files are waiting.",
      "Hämta appen från länken och dra den till Program.": "Get the app from the link and drag it to Applications.",
      "Lösenordet till sidan får du av mig separat.": "You get the page's password from me separately.",
      "Första gången: högerklicka på appen och välj Öppna.": "The first time: right-click the app and choose Open.",
      "Klistra in min adress under Ta emot: {addr}": "Paste my address under Receive: {addr}",
      "Koden: {code}": "The code: {code}",
      "Koden får du av mig separat.": "I'll give you the code separately.",
      "Tryck Hämta.": "Press Fetch.",
      "Filer till dig via DAP-Share": "Files for you on DAP-Share",
      "Meddelandet är kopierat": "The message is copied",
      "Markera och kopiera själv": "Select it and copy it yourself",
      "öppna Settings → Developer → Edit Config. Klistra in raderna, spara och starta om Claude. Lägg bara till delen": "open Settings → Developer → Edit Config. Paste the lines, save, and restart Claude. Add only the part",
      "om filen redan har": "if the file already has",
      "ChatGPT-appens chatt når bara servrar på internet, inte program på din dator. I Codex, OpenAIs app för kod, fungerar det: klistra in raderna i": "ChatGPT's chat reaches only servers on the internet, not programs on your computer. In Codex, OpenAI's app for code, it works: paste the lines into",
      "Inkorg": "Inbox",
      "Fil": "File",
      "Från": "From",
      "Vad": "What",
      "Rapport": "Report",
      "Status": "Status",
      "Vänner och förfrågningar": "Friends and requests",
      "Journal": "Journal",
      "Vem, när, typ och storlek. Aldrig innehåll.": "Who, when, kind and size. Never content.",
      "Rikta kameran mot den andres kod": "Point the camera at the other person's code",
      "Avbryt": "Cancel",
      "den andras adress, dap:crypto:…": "the other person's address, dap:crypto:…",
      "relä, värd:port": "relay, host:port",
      "eller datorns adress (t.ex. 192.168.1.20)": "or the computer's address (e.g. 192.168.1.20)",
      "port": "port",
      "…eller klistra in koden som text": "…or paste the code as text",
      "kod (om ni kommit överens om en)": "code (if you agreed on one)",
      "sammanhang (valfritt)": "context (optional)",
      "koden ni kommit överens om (minst 6 tecken)": "the code you agreed on (at least 6 characters)",
      "adresser, dap:crypto:… med komma emellan": "addresses, dap:crypto:… separated by commas",
      "sammanhang (valfritt, t.ex. nordic-ai-summit-2026)": "context (optional, e.g. nordic-ai-summit-2026)",
      "på det här nätverket: {a}": "on this network: {a}",
      "relä: ansluten": "relay: connected",
      "relä: inte ansluten": "relay: not connected",
      "inget relä: möten över internet går inte": "no relay: meetings over the internet are not possible",
      "syns på nätverket": "visible on the network",
      "syns inte på nätverket": "not visible on the network",
      "mDNS: andra agenter på samma nätverk ser den här": "mDNS: other agents on the same network see this one",
      "mDNS: andra agenter på samma nätverk ser inte den här": "mDNS: other agents on the same network do not see this one",
      "vän": "friend",
      "främling": "stranger",
      "Släpp in de gröna ({n})": "Let the green ones in ({n})",
      "Inga möten än. Dela en fil eller möt någon, så syns det här.": "No meetings yet. Share a file or meet someone, and it shows here.",
      "{n} fil från {who}": "{n} file from {who}",
      "{n} filer från {who}": "{n} files from {who}",
      "alla gröna": "all green",
      "alla röda": "all red",
      "{g} gröna, {r} röd": "{g} green, {r} red",
      "{g} gröna, {r} röda": "{g} green, {r} red",
      "väntar på ditt tryck": "waiting for your press",
      "det röda väntar i inkorgen": "the red ones wait in the inbox",
      "det gula väntar i inkorgen": "the yellow ones wait in the inbox",
      "det röda och gula väntar i inkorgen": "the red and yellow ones wait in the inbox",
      "i hubben": "in the hub",
      "väntar": "waiting",
      "i hubben ({f})": "in the hub ({f})",
      "Kasta": "Discard",
      "Tomt.": "Empty.",
      "Vänförfrågan från": "Friend request from",
      "Acceptera": "Accept",
      "Avböj": "Decline",
      "vän, utan knapp": "friend, without the button",
      "vän, med knapp": "friend, with the button",
      "Gör till främling": "Make a stranger",
      "Ta bort": "Remove",
      "Inga kontakter.": "No contacts.",
      "Träffade: ": "Met: ",
      "gör till vän": "make a friend",
      "den jag träffar fysiskt": "people I meet in person",
      "vänner": "friends",
      "namngivna": "named",
      "den som har koden": "anyone with the code",
      "till {who}": "to {who}",
      "{n} identiteter": "{n} identities",
      "till {when}": "until {when}",
      "delat av rådgivaren": "shared by the advisor",
      "Sluta dela": "Stop sharing",
      "Tittar: ser mappen och läget, inget mer": "Looks: sees the folder and the state, nothing more",
      "Föreslår: lägger förslag här, du säger ja eller nej": "Suggests: puts proposals here, you say yes or no",
      "Delar inom gränser: delar själv, men bara inom dina regler": "Shares within limits: shares by itself, but only within your rules",
      "En modell kan tala med agenten ({level}). Den når aldrig knappen, slussen, vännerna eller innehållet, utom filerna i ditt bibliotek om du tillåtit det.": "A model can talk to the agent ({level}). It never reaches the button, the airlock, the friends or the content, except the files in your library if you allowed it.",
      " Regler: {aud}, högst {h} h, högst {f} filer åt gången": " Rules: {aud}, at most {h} h, at most {f} files at a time",
      ", bara {x}": ", only {x}",
      "du sa ja": "you said yes",
      "du sa nej": "you said no",
      "togs tillbaka": "was withdrawn",
      "till {who} i {h} h": "to {who} for {h} h",
      "kod (minst 6 tecken) – du väljer den, inte rådgivaren": "code (at least 6 characters) – you choose it, not the advisor",
      "Inga förslag just nu.": "No proposals right now.",
      "dokument": "document",
      "bild": "picture",
      "video": "video",
      "ljud": "audio",
      "arkiv": "archive",
      "kontaktkort": "contact card",
      "länk": "link",
      "Lägg filer i mappen {folder}. Bocka för dem här och välj vem som får dem. Det som någon redan tagit emot och släppt in kan inte tas tillbaka.": "Put files in the folder {folder}. Tick them here and choose who gets them. What someone has already received and let in cannot be taken back.",
      "delas inte: ": "not shared: ",
      "Mappen är tom.": "The folder is empty.",
      "Bocka för minst en fil": "Tick at least one file",
      "Gick inte att dela: ": "Could not share: ",
      "Delar {n} fil": "Sharing {n} file",
      "Delar {n} filer": "Sharing {n} files",
      ", hoppade över {n}": ", skipped {n}",
      "{a} släpptes in, {b} väntar": "{a} let in, {b} waiting",
      "Insläppt i hubben": "Let into the hub",
      "Kastad": "Discarded",
      "Vän tillagd": "Friend added",
      "Vänner ser din delningsmapp": "Friends see your share folder",
      "Hitta folk och se vad dina vänner delar.": "Find people and see what your friends share.",
      "Hitta folk": "Find people",
      "Dina vänner": "Your friends",
      "En väns säkra filer kommer in utan knapp. Ni blir vänner när båda har sagt ja.": "A friend's safe files come in without the button. You become friends when both have said yes.",
      "Andra kan hitta dig": "Others can find you",
      "sök på namn, eller klistra in en adress (dap:crypto:…)": "search by name, or paste an address (dap:crypto:…)",
      "Sök": "Search",
      "Ska andra kunna hitta dig?": "Let others find you?",
      "Vad som visas och sparas": "What is shown and kept",
      "Blockera": "Block",
      "blockerad": "blocked",
      "Blockerad": "Blocked",
      "Häv blockering": "Unblock",
      "Blockeringen är hävd": "Unblocked",
      "Blockera {name}? De får inget från dig, och deras förfrågningar visas inte. De får inte veta det.": "Block {name}? They get nothing from you, and their requests are not shown. They are not told.",
      "Blockerade. De får inget från dig och deras förfrågningar visas inte. De får inte veta att de är blockerade.": "Blocked. They get nothing from you and their requests are not shown. They are not told they are blocked.",
      "1 vänförfrågan till hölls tillbaka den senaste timmen (högst 10 nya i timmen).": "1 more friend request was held back in the last hour (at most 10 new an hour).",
      "{n} vänförfrågningar till hölls tillbaka den senaste timmen (högst 10 nya i timmen).": "{n} more friend requests were held back in the last hour (at most 10 new an hour).",
      "Den som har appen kan se ditt namn och skicka en vänförfrågan. Bara vänner du accepterar ser dina filer. Du kan ändra dig under Vänner.": "People with the app can see your name and send you a friend request. Only friends you accept can see your files. You can change this under Friends.",
      "Ja, gör mig synlig": "Yes, make me visible",
      "Nej": "No",
      "Sök bland dem som valt att synas. Skicka en vänförfrågan; när den andra säger ja ser ni varandras delningsmappar.": "Search among the people who chose to be visible. Send a friend request; when the other person says yes, you see each other's share folders.",
      "Katalogen finns inte på det här reläet än. Du kan fortfarande lägga till en vän med en kod eller när ni möts.": "This relay does not have the directory yet. You can still add a friend with a code or when you meet.",
      "ja, som {name}": "yes, as {name}",
      "ja, ansluter …": "yes, connecting …",
      "nej": "no",
      "Sluta synas": "Stop being visible",
      "Bli synlig": "Become visible",
      "frågad, väntar på svar": "asked, waiting for an answer",
      "Bli vänner": "Add friend",
      "Visar {a} av {b}. Sök på ett namn för att hitta fler.": "Showing {a} of {b}. Search for a name to find more.",
      "Ingen hittades.": "Nobody found.",
      "Väntar på svar från: ": "Waiting for an answer from: ",
      "Nu kan andra hitta dig": "Others can now find you",
      "Du syns inte i katalogen": "You are not in the directory",
      "skickar vänförfrågan …": "sending friend request …",
      "Ni är vänner nu": "You are friends now",
      "Förfrågan skickas när de är online": "The request is sent when they are online",
      "Vänförfrågan skickad": "Friend request sent",
      "Ska dina vänner se din delningsmapp?": "Should your friends see your share folder?",
      "Då kan vänner du har accepterat hämta det som ligger i mappen, utan att du delar fil för fil. Ingen annan ser den. Du kan ändra dig under Vänner.": "If you say yes, the friends you have accepted can fetch whatever is in the folder, and you no longer share file by file. Nobody else sees it. You can change this under Friends.",
      "Ja, visa den för mina vänner": "Yes, show it to my friends",
      "Nej, jag väljer själv varje gång": "No, I choose each time",
      "på: {n} fil": "on: {n} file",
      "på: {n} filer": "on: {n} files",
      "av": "off",
      "Visa mappen": "See folder",
      "du har den": "you have it",
      "Hämta alla": "Fetch all",
      "Stäng": "Close",
      "Hos {name}": "At {name}'s",
      "Utvalt åt dig": "Picked for you",
      "Delat med dig": "Shared with you",
      "I mappen": "In the folder",
      "Inget just nu.": "Nothing right now.",
      "Som det var {date}": "As it was on {date}",
      " och {n} till när {name}s dator är på": " and {n} more when {name}'s computer is on",
      "Väntar på att nå {name}": "Waiting to reach {name}",
      "Kom inte fram innan det tog slut": "Did not arrive before it ended",
      "Dina vänner ser nu din delningsmapp": "Your friends now see your share folder",
      "Dina vänner ser inte mappen": "Your friends do not see the folder",
      "tittar i mappen …": "looking in the folder …",
      "hämtar …": "fetching …",
      "Hämtade {n} fil": "Fetched {n} file",
      "Hämtade {n} filer": "Fetched {n} files",
      ", {n} gick inte": ", {n} did not work",
      ", {n} hade du redan": ", {n} you had already",
      "Delas inte längre": "No longer shared",
      "Den delningen fanns inte kvar": "That share was already gone",
      "En äldre plats öppnas fortfarande när du loggar in. Stäng av här. Slå sedan på igen från appen där den ligger nu, om du vill.": "An older place is still opened when you log in. Turn it off here. Then turn it on again from the app where it is now, if you like.",
      " som rådgivaren föreslog": " as the advisor proposed",
      "Gick inte: ": "Did not work: ",
      "Avböjt": "Declined",
      "Adressen är kopierad": "The address is copied",
      "Markera adressen och kopiera den själv": "Select the address and copy it yourself",
      "Gäller en gång, till {t}. Visa den för personen framför dig.": "Works once, until {t}. Show it to the person in front of you.",
      " Koden bär reläadressen: det går även om ni är på olika nät.": " The code carries the relay address: it works even if you are on different networks.",
      "Ingen kamera i den här webbläsaren – klistra in koden som text": "No camera in this browser – paste the code as text",
      "Kameran kräver HTTPS – öppna appen via en säker adress, eller klistra in koden som text": "The camera needs HTTPS – open the app at a secure address, or paste the code as text",
      "Kameran gick inte att öppna: ": "The camera could not be opened: ",
      "Det var ingen DAP-kod": "That was not a DAP code",
      "Kod skannad: möter {id} …": "Code scanned: meeting {id} …",
      "möter {id} …": "meeting {id} …",
      "möter …": "meeting …",
      "Mötet misslyckades: ": "The meeting failed: ",
      "Möte med {name}": "Meeting with {name}",
      " (via relä)": " (through the relay)",
      ": tog emot {a}, erbjöd {b}": ": received {a}, offered {b}",
      ", vänförfrågan {s}": ", friend request {s}",
      "Koden gick inte att läsa": "The code could not be read",
      "Ange den andras dap:crypto:… bredvid reläet": "Enter the other person's dap:crypto:… next to the relay",
      "Fyll i den andras adress, en dator på nätverket eller en skannad kod": "Fill in the other person's address, a computer on the network or a scanned code",
      "Ingen annan agent syns på det här nätverket just nu.": "No other agent is visible on this network right now.",
      "kunde inte söka": "could not search",
      "Öppna mappen": "Open the folder",
      "Skicka": "Send",
      "Ta emot": "Receive",
      "Hämta": "Fetch",
      "Fler val": "More choices",
      "Mer": "More",
      "nivå {n}": "level {n}",
      "pausad": "paused",
      "Nivå": "Level",
      "Senaste rapporten": "Latest report",
      "Projektets filer": "Project files",
      "Öppnar projektets mapp med filerna i Finder.": "Opens the project's folder with its files in Finder.",
      "{n} från din vän som väntar på ditt ja": "{n} from your friend that wait for your yes",
      "Skicka också {name}s fil ({n})": "Send {name}'s file too ({n})",
      "Skicka också {name}s filer ({n})": "Send {name}'s files too ({n})",
      "Kör repot program på en pull request (GitHub Actions), körs de på det som ligger på grenen.": "If the repository runs programs on a pull request (GitHub Actions), they run on what is on the branch.",
      "Skickat till GitHub": "Sent to GitHub",
      "{name}s filer går dit av sig själva bara på nivå 3; annars frågar DAP-Share dig först. Kör repot program på en pull request (GitHub Actions), körs de på det som ligger på grenen.": "{name}'s files go there by themselves only at level 3; otherwise DAP-Share asks you first. If the repository runs programs on a pull request (GitHub Actions), they run on what is on the branch.",
      "På den här datorn: öppna github.com/login/device och skriv koden:": "On this computer, open github.com/login/device and type this code:",
      "Väntar på GitHub … Koden gäller till {time}.": "Waiting for GitHub … The code is good until {time}.",
      "På GitHubs sida väljer du vilka repon DAP-Share får nå.": "On GitHub's page you choose which repositories DAP-Share may reach.",
      "Öppna GitHub": "Open GitHub",
      "Titta igen": "Look again",
      "Välj repon på GitHubs sida": "Choose repositories on GitHub's page",
      "DAP-Share når inget repo än. Välj ett på GitHubs sida, och tryck sedan Titta igen.": "DAP-Share reaches no repository yet. Choose one on GitHub's page, then press Look again.",
      "privat": "private",
      "öppet för alla": "public",
      "Mapp i repot (tom = hela repot)": "Folder in the repository (empty = the whole repository)",
      "Ett projekt rymmer högst 50 filer en sida, en mappnivå djupt: välj mappen arbetet ligger i. Filer under .github/ ändras aldrig: de är program som GitHub kör.": "A project holds at most 50 files a side, one folder level deep: choose the folder the work is in. Files under .github/ are never changed: they are programs GitHub runs.",
      "Koppla": "Connect",
      "Saknas repot?": "Is the repository missing?",
      "{n} djupare än en mapp": "{n} deeper than one folder",
      "{n} över 25 MiB": "{n} over 25 MiB",
      "{n} program som väntar": "{n} programs that wait",
      "{n} som projektet redan ändrat": "{n} the project already changed",
      "{n} som inte fick plats": "{n} that did not fit",
      "Följer inte med: ": "Left out: ",
      "Logga in på GitHub igen": "Sign in to GitHub again",
      "DAP-Share når inte det repot. Välj det på GitHubs sida.": "DAP-Share cannot reach that repository. Choose it on GitHub's page.",
      "GitHub svarar inte. Försök igen.": "GitHub does not answer. Try again.",
      "GitHubs certifikat gick inte att kontrollera på den här datorn. Stämmer datorns klocka? Försök igen.": "GitHub's certificate could not be checked on this computer. Is the computer's clock right? Try again.",
      "Datorn når inte GitHub. Är nätet på? Försök igen.": "The computer cannot reach GitHub. Is the network on? Try again.",
      "Grenen ändrades på GitHub. DAP-Share försöker igen.": "The branch was changed on GitHub. DAP-Share tries again.",
      "GitHub sa nej": "GitHub said no",
      "det finns ingen öppen pull request": "there is no open pull request",
      "Grenen har ändringar som DAP-Share inte gjort. Titta på GitHub och slå ihop där.": "The branch has changes DAP-Share did not make. Look on GitHub and merge there.",
      "GitHub kan inte slå ihop den nu (en krock, eller repots regler). Öppna pull requesten.": "GitHub cannot merge it now (a conflict, or the repository's rules). Open the pull request.",
      "öppen": "open",
      "sammanslagen": "merged",
      "stängd": "closed",
      "Pull request #{n}": "Pull request #{n}",
      "{n} fil ändrad": "{n} file changed",
      "{n} filer ändrade": "{n} files changed",
      "uppdaterad {when}": "updated {when}",
      "Ingen pull request än. Den görs vid nästa rapport.": "No pull request yet. It is made at the next report.",
      "mapp {folder}/": "folder {folder}/",
      "Ingen AI kan slå ihop. Det gör du: här, eller på GitHub.": "No AI can merge. You do: here, or on GitHub.",
      "Öppna pull request": "Open the pull request",
      "Hämta senaste från {base}": "Fetch the latest from {base}",
      "Logga in på GitHub": "Sign in to GitHub",
      "Vilket repo?": "Which repository?",
      "Koppla bort {repo}? Grenen och pull requesten blir kvar på GitHub. Inget mer skickas dit.": "Disconnect {repo}? The branch and the pull request stay on GitHub. Nothing more is sent there.",
      "Ja, koppla bort": "Yes, disconnect",
      "Slå ihop": "Merge",
      "Slå ihop pull request #{n} till {base} i {repo}? Arbetet blir en del av repot. Det går inte att ångra härifrån.": "Merge pull request #{n} into {base} in {repo}? The work becomes part of the repository. It cannot be undone from here.",
      "Ja, slå ihop": "Yes, merge",
      "Pull request #{n} är sammanslagen": "Pull request #{n} is merged",
      "mappen går inte att använda": "the folder cannot be used",
      "GitHub kopplat": "GitHub connected",
      "{n} fil hämtad från GitHub": "{n} file fetched from GitHub",
      "{n} filer hämtade från GitHub": "{n} files fetched from GitHub",
      "Inget nytt på GitHub": "Nothing new on GitHub",
      "Koppla GitHub": "Connect GitHub",
      "Koppla bort GitHub": "Disconnect GitHub",
      "Pull request #{pr} öppnad": "Pull request #{pr} opened",
      "Pull request #{pr} uppdaterad: {n} fil": "Pull request #{pr} updated: {n} file",
      "Pull request #{pr} uppdaterad: {n} filer": "Pull request #{pr} updated: {n} files",
      "Pull request #{pr} sammanslagen": "Pull request #{pr} merged",
      "Pull request #{pr} stängd": "Pull request #{pr} closed",
      "Arbeta i ett GitHub-repo?": "Work in a GitHub repository?",
      "Båda AI:ernas arbete går till en gren och en pull request, vid varje rapport.": "Both AIs' work goes to a branch and one pull request, at each report.",
      "Om du vill. Din AI och {name}s AI arbetar i projektet som vanligt. DAP-Share lägger deras arbete på en gren och i en pull request. Ingen AI kan slå ihop: det gör du.": "Optional. Your AI and {name}'s AI work in the project as usual. DAP-Share puts their work on a branch and in one pull request. No AI can merge: you do.",
      "Ingen AI får en GitHub-nyckel. Ingen AI kan slå ihop. {name} ser repot i uppdraget före start.": "No AI gets a GitHub key. No AI can merge. {name} sees the repository in the brief before Start.",
      "GitHub: filerna under files/ i det här projektet går till {repo}, på en gren och i en pull request, vid varje rapport. Ingen AI kan slå ihop.": "GitHub: the files under files/ in this project go to {repo}, on a branch and in one pull request, at each report. No AI can merge.",
      "Möt på andra sätt": "Other ways to meet",
      "Nätverk": "Network",
      "Här visas det du tar emot.": "What you receive shows up here.",
      "Filer i {folder}": "Files in {folder}",
      "Lägg filer i delningsmappen.": "Put files in the share folder.",
      "Stäng av DAP-Share": "Stop DAP-Share",
      "Stäng av DAP-Share? Ingen kan nå dig förrän du öppnar appen igen.": "Stop DAP-Share? Nobody can reach you until you open the app again.",
      "DAP-Share är avstängd": "DAP-Share is stopped",
      "Öppna appen igen när du vill dela eller ta emot. Det du redan släppt in ligger kvar i din mapp.": "Open the app again when you want to share or receive. What you already let in stays in your folder.",
      "Mappen gick inte att öppna": "The folder could not be opened",
      "Din telefon, var du än är": "Your phone, from anywhere",
      "Telefonen når agenten på den här datorn över internet, krypterat hela vägen. Den får göra det du gör här, utom att ändra inställningarna. Högst tre telefoner.": "Your phone reaches the agent on this computer over the internet, encrypted all the way. It may do what you do here, except change the settings. At most three phones.",
      "Anslut en telefon": "Connect a phone",
      "Öppna dapshare.app/beta/remote på telefonen och lägg sidan på hemskärmen: Dela → Lägg till på hemskärmen.": "Open dapshare.app/beta/remote on your phone and add the page to your home screen: Share → Add to Home Screen.",
      "Öppna den från hemskärmen och tryck på Skanna koden på min dator.": "Open it from the home screen and press Scan the code on my computer.",
      "Jämför de fyra siffrorna på telefonen med dem som visas här, och svara sedan här.": "Compare the four digits on the phone with the ones shown here, then answer here.",
      "Koden gäller en gång, i fem minuter: till {t}.": "The code works once, for five minutes: until {t}.",
      "Ingen telefon är ansluten än.": "No phone is connected yet.",
      "ansluten nu": "connected now",
      "inte ansluten nu": "not connected now",
      "Tillagd {a} · senast använd {b}": "Added {a} · last used {b}",
      "Ta bort {name}? Den kommer inte in igen förrän du ansluter den på nytt.": "Remove {name}? It cannot get in again until you connect it anew.",
      "Ja, ta bort": "Yes, remove",
      "Alla {max} platserna är tagna. Ta bort en telefon för att ansluta en ny.": "All {max} places are taken. Remove a phone to connect a new one.",
      "Just nu kan ingen kod göras: telefonen når datorn genom agentens relä, och det saknas eller har inget namn.": "No code can be made right now: the phone reaches the computer through the agent's relay, and there is none, or it has no name.",
      "En telefon vill bli din fjärrkontroll": "A phone wants to be your remote",
      "Den kallar sig {name}": "It calls itself {name}",
      "Tryck ja bara om din egen telefon just nu visar samma fyra siffror. Visar den något annat, eller ingenting: tryck nej. En fjärrkontroll får göra allt du gör här, utom att ändra inställningarna.": "Press yes only if your own phone is showing the same four digits right now. If it shows anything else, or nothing: press no. A remote may do everything you do here, except change the settings.",
      "Ja, tillåt": "Yes, allow",
      "Ska telefonen fungera även när datorn är av? Den får då nycklarna till det som ligger i molnet.": "Should the phone work when the computer is off too? It is then given the keys to what lies in the cloud.",
      "Ja": "Yes",
      "Bara när datorn är på": "Only when the computer is on",
      "Fungerar även när datorn är av": "Works when the computer is off too",
      "Fungerar bara när datorn är på": "Works only when the computer is on",
      "Får ta över om datorn försvinner": "May take over if the computer is gone",
      "{name}s dator är borta. {name} fortsätter från sin telefon med en ny adress. Godta?": "{name}'s computer is gone. {name} goes on from their phone with a new address. Accept?",
      "Godta": "Accept",
      "{name} erbjöd mer än telefonen tar emot nu. Släpp in eller kasta något som väntar.": "{name} offered more than the phone takes in now. Let in or discard something that is waiting.",
      "Mottaget som väntar på telefonen: {x} av {y}": "Received and waiting on the phone: {x} of {y}",
      "(webbläsarens gräns)": "(the browser's limit)",
      "(webbläsaren säger inte sin gräns)": "(the browser does not say its limit)",
      "telefonen har inte plats för fler mottagna filer just nu": "the phone has no room for more received files right now",
      "inkorgen är full": "the inbox is full",
      "avsändarens kvot är full": "this friend's share of the inbox is full",
      "för många filer väntar redan från den vännen": "too many files from this friend are waiting already",
      "Vänförfrågningar när allt är av": "Friend requests while everything is off",
      "Den som vill bli din vän kan lämna en förfrågan i molnet när telefonen är stängd. För att försegla den visas ditt kort: nycklarna och när det senast förnyades.": "Someone who wants to be your friend can leave a request in the cloud while the phone is closed. To seal it, your card is shown: the keys and when it was last renewed.",
      "Den som vill bli din vän kan lämna en förfrågan i molnet när datorn är av. För att försegla den visas ditt kort: nycklarna och när det senast förnyades.": "Someone who wants to be your friend can leave a request in the cloud while the computer is off. To seal it, your card is shown: the keys and when it was last renewed.",
      "ingen sådan förfrågan": "no such request",
      "1 vänförfrågan till den gamla adressen kan inte besvaras längre.": "1 friend request to the old address can no longer be answered.",
      "{n} vänförfrågningar till den gamla adressen kan inte besvaras längre.": "{n} friend requests to the old address can no longer be answered.",
      "{name}s gamla adress hörs av igen": "{name}'s old address is heard from again",
      "Lägg till igen": "Add again",
      "{n} ny adress": "{n} new address",
      "{n} nya adresser": "{n} new addresses",
      "Vännen har sin nya adress": "The friend has their new address",
      "Ingenting ändrades": "Nothing changed",
      "vald av sig själv, som den första": "chosen by itself, as the first",
      "Ingen ska ta över": "Nobody is to take over",
      "Den här telefonen får ta över om datorn försvinner": "This phone may take over if the computer is gone",
      "Ingen telefon tar över om datorn försvinner": "No phone takes over if the computer is gone",
      "säger att den är {p}": "says it is {p}",
      "annat": "something else",
      "ny nyckel {d}": "new key {d}",
      "Den här telefonen kan inte fungera utan datorn: {why}": "This phone cannot work without the computer: {why}",
      "öppna DAP-Share Beta från hemskärmen": "open DAP-Share Beta from the Home Screen",
      "den här webbläsaren kan inte hålla nycklar säkert": "this browser cannot keep keys safely",
      "koppla telefonen igen": "connect the phone again",
      "Koppla igen": "Connect again",
      "{name} kunde inte läggas till: koppla den igen": "{name} could not be added: connect it again",
      "Telefonen fungerar även när datorn är av": "The phone works when the computer is off too",
      "Telefonen fungerar bara när datorn är på": "The phone works only when the computer is on",
      "Telefonen är ansluten": "The phone is connected",
      "Telefonen släpptes inte in": "The phone was not let in",
      "Den frågan gäller inte längre": "That question no longer stands",
      "Telefonen är borttagen": "The phone is removed",
      "Telefonen var redan borttagen": "The phone was already removed",
      "Koden är tillbakatagen": "The code is taken back",
      "Fjärrkontroll": "Remote",
      "Fjärrkontroll: din telefon når {name}, krypterat hela vägen.": "Remote: your phone is reaching {name}, encrypted all the way.",
      "Det här är din telefon som fjärrkontroll för {name}. Inställningarna ändrar du på datorn: AI-agenten, det du gillar, vem som hittar dig, vad dina vänner ser, telefonerna och att stänga av.": "This is your phone as a remote for {name}. You change the settings on the computer: the AI agent, what you like, who can find you, what your friends see, the phones, and stopping the app.",
      "Det här ändrar du på datorn.": "You change this on the computer.",
      "Visa som kod": "Show as a code",
      "Version": "Version",
      "Två saker att bestämma": "Two things to decide",
      "Vänner, Dela och Inställningar finns i raden längst ner.": "Friends, Share and Settings are in the row at the bottom.",
      "Vänner, Dela och Inställningar finns i raden till vänster.": "Friends, Share and Settings are in the row at the left.",
      "Gick inte att kasta: filen var inte längre förseglad": "Could not discard: the file was no longer sealed",
      "Väntar på ditt ja": "Waiting for your yes",
      "Inget väntar.": "Nothing is waiting.",
      "I närheten · samma wi-fi": "Nearby · same Wi-Fi",
      "I närheten · samma wi-fi som datorn": "Nearby · the same Wi-Fi as the computer",
      "Träffade": "Met",
      "Träffade ({n})": "Met ({n})",
      "Blockerade": "Blocked",
      "Blockerade ({n})": "Blocked ({n})",
      "Lägg till vän": "Add a friend",
      "Skanna deras kod": "Scan their code",
      "Skriv in en adress": "Enter an address",
      "Den andras adress, dap:crypto:…, som de skickat dig. Förfrågan går genom reläet.": "The other person's address, dap:crypto:…, as they sent it to you. The request goes through the relay.",
      "Koden är datorns adress. Den andra skannar den, och mötet går genom reläet.": "The code is the computer's address. The other person scans it, and the meeting goes through the relay.",
      "Skriv den andras adress, dap:crypto:…": "Enter the other person's address, dap:crypto:…",
      "Dela filer": "Share files",
      "Hämta med en kod": "Fetch with a code",
      "Ute nu": "Out now",
      "Vänner ser din delningsmapp som den är. Lägg filer där, så behövs inget tryck.": "Friends see your share folder as it is. Put files there, and no press is needed.",
      "Det som kommer in väntar förseglat under Hem tills du säger ja.": "What comes in waits sealed under Home until you say yes.",
      "Det du gillar · Biblioteket": "What you like · The library",
      "Vänner får": "Friends get",
      "Koppla Claude eller Codex": "Connect Claude or Codex",
      "Raderna som låter en modell tala med agenten på den här datorn. Den når aldrig knappen, slussen, vännerna eller innehållet, utom filerna i ditt bibliotek om du tillåtit det.": "The lines that let a model talk to the agent on this computer. It never reaches the button, the airlock, the friends or the content, except the files in your library if you allowed it.",
      "Inkorg och journal": "Inbox and journal",
      "Språk · Om · Integritet": "Language · About · Privacy",
      "Senast avgjorda förslag": "The last proposals decided",
      "Vem som hittar dig, vad dina vänner ser, och vems gröna filer som går rakt in.": "Who can find you, what your friends see, and whose green files go straight in.",
      "Vänner du accepterat hämtar det som ligger i mappen, utan att du delar fil för fil.": "Friends you have accepted fetch what is in the folder, without you sharing file by file.",
      "Gröna filer som går rakt in": "Green files that go straight in",
      "Bara filer granskningen fann rena, aldrig program. Gula och röda väntar alltid på ditt tryck.": "Only files the review found clean, never programs. Yellow and red always wait for your press.",
      "Vem, när, typ och storlek, med granskningens rapport. Aldrig innehåll.": "Who, when, kind and size, with the review's report. Never content.",
      "Alla": "All",
      "Mottaget": "Received",
      "Skickat": "Sent",
      "Rakt in": "Straight in",
      "När": "When",
      "Vem": "Who",
      "Integritet": "Privacy",
      "DAP-Share © 2026 Spiridon Iconomou. Alla rättigheter förbehållna. Protokollet är fritt (Apache-2.0).": "DAP-Share © 2026 Spiridon Iconomou. All rights reserved. The protocol is free (Apache-2.0).",
      "Hem": "Home",
      "Agent på": "Agent on",
      "Agent av": "Agent off",
      "Molnet på": "Cloud on",
      "Molnet görs": "Cloud being made",
      "görs": "being made",
      "Molnet görs.": "The cloud is being made.",
      "Molnet kunde inte göras än; försöker igen.": "The cloud could not be made yet; trying again.",
      // A make refused for want of an invitation (docs/CLOUD.md §9.2, §9.6).
      "Molnet väntar på en inbjudan": "Cloud waits for an invitation",
      "väntar på inbjudan": "waiting for an invitation",
      "Molnet väntar på plats": "Cloud waits for room",
      "väntar på plats": "waiting for room",
      "Molnet behöver en inbjudan: en vän som redan har molnet. Datorn frågar igen av sig själv.": "The cloud needs an invitation: a friend who already has it. The computer asks again by itself.",
      "Du är inbjuden, men molnet tar inte in fler just nu. Datorn frågar igen av sig själv.": "You are invited, but the cloud takes no more for now. The computer asks again by itself.",
      "Molnet {p} %": "Cloud {p} %",
      "Molnet behöver dig": "Cloud needs you",
      // The cloud's row and page (docs/CLOUD.md §9.6), word for word.
      "Molnet": "Cloud",
      "Dina vänner kan hämta det du delar även när datorn är av. Allt ligger förseglat; servern kan inte läsa något.": "Your friends can fetch what you share even when this computer is off. Everything is sealed; the server cannot read any of it.",
      "skickar {p} %": "sending {p} %",
      "{n} ändring på väg": "{n} change on its way",
      "{n} ändringar på väg": "{n} changes on their way",
      "fullt": "full",
      "behöver dig": "needs you",
      "inget moln här": "no cloud here",
      "Det här skickas: {size}. Hur lång tid det tar visas när det har börjat.": "To be sent: {size}. How long it takes shows once it has started.",
      "Skickar {p} % · cirka {m} min kvar": "Sending {p} % · about {m} min left",
      "{size} finns bara på datorn": "{size} is only on this computer",
      "Vänner ser din mapp till {date}": "Friends see your folder until {date}",
      "1 vän har en äldre DAP-Share och ser inget när datorn är av": "1 friend has an older DAP-Share and sees nothing while this computer is off",
      "{n} vänner har en äldre DAP-Share och ser inget när datorn är av": "{n} friends have an older DAP-Share and see nothing while this computer is off",
      "1 ändring på väg till molnet": "1 change on its way to the cloud",
      "{n} ändringar på väg till molnet": "{n} changes on their way to the cloud",
      "Molnet är fullt. Det som inte får plats finns bara på datorn.": "The cloud is full. What does not fit is only on this computer.",
      "Datorns klocka skiljer sig från molnets med {m} min. Inget stoppas; kontrollera tiden i Systeminställningar.": "This computer's clock differs from the cloud's by {m} min. Nothing is stopped; check the time in System Settings.",
      "Datorns klocka gick fel; vännerna tar emot igen {date}.": "This computer's clock was wrong; friends accept again on {date}.",
      "DAP-Share används nu på en annan dator med samma nyckel.": "DAP-Share is now used on another computer with the same key.",
      "Använd den här igen": "Use this one again",
      "Telefonen är borttagen här och i molnet. {a} av {b} vänner vet det; de andra litar på den till {date}.": "The phone is removed here and in the cloud. {a} of {b} friends know; the others trust it until {date}.",
      "Försegla allt igen (cirka {m} min)": "Seal everything again (about {m} min)",
      "1 ändring från en borttagen telefon": "1 change from a removed phone",
      "{name} stängdes ute av {by} {date}.": "{name} was shut out by {by} on {date}.",
      "låskoden": "the lock code",
      "Telefon": "Phone",
      "datorn": "the computer",
      "{name} bestämde {a} saker och ändrade {b} filer innan den stängdes ute.": "{name} decided {a} things and changed {b} files before it was shut out.",
      "Släpp in igen och gör det": "Let back in and do it",
      "Släpp in igen men gör det inte": "Let back in but do not do it",
      "Ta bort telefonen": "Remove the phone",
      "Servern säger att {name} är utestängd": "The server says {name} is shut out",
      "Släpp in igen": "Let back in",
      "Stäng ute på datorn också": "Shut out on the computer too",
      "1 beslut från telefonen gjordes inte": "1 decision from the phone was not done",
      "{n} beslut från telefonen gjordes inte": "{n} decisions from the phone were not done",
      "1 fil från telefonen lades i mappen": "1 file from the phone was put in the folder",
      "{n} filer från telefonen lades i mappen": "{n} files from the phone were put in the folder",
      "{name} från telefonen gick inte att öppna": "{name} from the phone could not be opened",
      "Låskod": "Lock code",
      "Gör en låskod": "Make a lock code",
      "Ta tillbaka låskoden": "Take the lock code back",
      "Den som hittar koden kan stänga ute dina telefoner ur molnet tills du är hemma, inget mer. Vännerna ser din mapp som de senast såg den tills datorn är på.": "Whoever finds the code can shut your phones out of the cloud until you are home, nothing more. Friends see your folder as they last saw it until the computer is on.",
      "Koden visas bara nu. Skriv ut den eller skriv av den.": "The code is shown only now. Print it or copy it down.",
      "någon annan enhet bestämde annat": "another device decided otherwise",
      "finns inte längre": "is no longer there",
      "telefonen är inte kvar i molnet": "the phone is no longer in the cloud",
      "den var utestängd": "it was shut out",
      "datorn såg en annan färg": "the computer saw another colour",
      "inte ett beslut": "not a decision",
      "{n} ändringar från en borttagen telefon": "{n} changes from a removed phone",
      "Behåll": "Keep",
      "Borttaget i molnet de senaste 7 dagarna: {n}": "Removed in the cloud in the last 7 days: {n}",
      "Det äldsta borttagna raderades tidigare, för att platsen tog slut.": "The oldest removed items were deleted early, because the room ran out.",
      "Molnet hade raderats efter 180 dagar utan kontakt. Ett nytt är gjort och allt skickas igen.": "The cloud was deleted after 180 days without contact. A new one is made and everything is sent again.",
      "Den här reläservern har inget moln.": "This relay has no cloud.",
      "Stäng av molnet": "Turn off the cloud",
      "Det som ligger i molnet raderas. Slår du på igen skickas allt på nytt.": "What is in the cloud is deleted. If you switch on again, everything is sent again.",
      "Görs i molnet när datorn når det": "Done in the cloud when the computer reaches it",
      "Offline": "Offline",
      "Offline · {h} h": "Offline · {h} h",
      "{n} väntar": "{n} waiting",
      "Inget väntar": "Nothing waiting",
      "Krypterat hela vägen via {host}": "Encrypted all the way via {host}",
      "Inget relä": "No relay",
      "Förseglat tills du säger ja.": "Sealed until you say yes.",
      "Har du fått en kod? Dela → Hämta med en kod.": "Were you given a code? Share → Fetch with a code.",
      "{n} fil": "{n} file",
      "{n} filer": "{n} files",
      "{n} vänförfrågan": "{n} friend request",
      "{n} vänförfrågningar": "{n} friend requests",
      "{n} förslag": "{n} proposals",
      "{n} väntar på ditt ja": "{n} waiting for your yes",
      "Idag: ": "Today: ",
      "{n} från {who} gick rakt in": "{n} from {who} went straight in",
      "{n} gick rakt in": "{n} went straight in",
      "{n} vald av din agent": "{n} picked by your agent",
      "{n} valda av din agent": "{n} picked by your agent",
      "{n} delning ute": "{n} share out",
      "{n} delningar ute": "{n} shares out",
      "{m} min kvar att svara": "{m} min left to answer",
      "Telefon frågar": "A phone asks",
      "Förseglat · rött först": "Sealed · red first",
      "Ångra": "Undo",
      "Kom {t}": "Came {t}",
      "träffad": "met",
      "okänd med kod": "unknown with a code",
      "Vänförfrågningar": "Friend requests",
      "Din agent föreslår": "Your agent proposes",
      "Gröna filer från {name} stannade: något {colour} kom": "Green files from {name} stopped: something {colour} came",
      "rött": "red",
      "gult": "yellow",
      "Slå på igen": "Turn on again",
      "OK": "OK",
      "Ser din mapp": "Sees your folder",
      "{n} vald åt dig": "{n} picked for you",
      "{n} valda åt dig": "{n} picked for you",
      "{n} ny i {name}s mapp": "{n} new in {name}'s folder",
      "{n} nya i {name}s mapp": "{n} new in {name}'s folder",
      "Frågad · väntar på svar": "Asked · waiting for an answer",
      "Ta tillbaka": "Take back",
      "Förfrågan är tillbakatagen": "The request is taken back",
      "Gröna filer från {name} går rakt in": "Green files from {name} go straight in",
      "Bara filer granskningen fann rena, aldrig program. Gula och röda väntar alltid på ditt tryck. Pausas om {name} skickar något rött eller gult.": "Only files the review found clean, never programs. Yellow and red always wait for your press. Paused if {name} sends something red or yellow.",
      "{name}s mapp · hämtas till din Mac": "{name}'s folder · fetched to your Mac",
      "Uppdatera": "Refresh",
      "Hämta alla ({n})": "Fetch all ({n})",
      "Delningar till {name}: {n} ute": "Shares to {name}: {n} out",
      "Stoppa alla": "Stop all",
      "Stoppa": "Stop",
      "{n} delning stoppad": "{n} share stopped",
      "{n} delningar stoppade": "{n} shares stopped",
      "tittar": "looks",
      "föreslår": "suggests",
      "delar inom gränser": "shares within limits",
      "delar fritt": "shares freely",
      "läser biblioteket": "reads the library",
      "hitta dig": "find you",
      "se mappen": "see the folder",
      "rakt in": "straight in",
      "{n} telefon": "{n} phone",
      "{n} telefoner": "{n} phones",
      "vaken": "awake",
      "startar vid inloggning": "starts at login",
      "Inga vänner än.": "No friends yet.",
      "Pausad: något {colour} kom": "Paused: something {colour} came",
      "vald av din agent": "picked by your agent",
      "delning ute": "share out",
      "gick rakt in": "went straight in",
      "pausade det gröna flödet": "paused the green flow",
      "Från din telefon": "From your phone",
      "Mötas": "Meet",
      "bara på datorn": "only on the computer",
      "filen kan inte visas här": "the file cannot be shown here",
      "Delat": "Shared",
      "Bibliotek": "Library",
      "Mappar": "Folders",
      // The owner's phone as a device (docs/CLOUD.md §10.12).
      "Från din telefon, via molnet": "From your phone, via the cloud",
      "Datorn svarar inte · via molnet": "The computer is not answering · via the cloud",
      "via molnet": "via the cloud",
      "Som det var {t}. Det du gör här görs på datorn när den svarar igen.": "As it was at {t}. What you do here is done on the computer when it answers again.",
      "Som det var {t}.": "As it was at {t}.",
      "Görs när datorn är på": "Done when the computer is on",
      "Väntar på datorn": "Waits for the computer",
      "Granska": "Check",
      "Datorn gjorde inte: {what} ({why})": "The computer did not: {what} ({why})",
      "Släpp in {name} igen": "Let {name} back in",
      "Bli vänner med {name}": "Become friends with {name}",
      "Släpp in en fil": "Let a file in",
      "Kasta en fil": "Throw away a file",
      "Stäng av direkt in": "Turn off straight in",
      // A friend's level (docs/AGENTS.md §2, §7.2).
      "Nivå 1 · Allt väntar på ditt ja": "Level 1 · Everything waits for your yes",
      "Nivå 2 · Gröna går rakt in": "Level 2 · Green goes straight in",
      "Nivå 3 · Allt går rakt in": "Level 3 · Everything goes straight in",
      "Allt från {name} väntar på ditt ja.": "Everything from {name} waits for your yes.",
      "Filer granskningen fann rena går rakt in, aldrig program. Gula och röda väntar på ditt tryck. Pausas om {name} skickar något rött eller gult.": "Files the review found clean go straight in, never programs. Yellow and red wait for your press. Pauses if {name} sends something red or yellow.",
      "Allt från {name} går rakt in utan att fråga dig, även program i era projekt. Inget startas någonsin av DAP-Share. Färgen visas ändå.": "Everything from {name} goes straight in without asking you, programs in your projects too. DAP-Share never starts anything. The colour is still shown.",
      "Nivå 3 för {name}? Allt {name} skickar går rakt in, även program i era projekt. Du blir inte tillfrågad igen förrän du sänker nivån.": "Level 3 for {name}? Everything {name} sends goes straight in, programs in your projects too. You will not be asked again until you lower the level.",
      "Ja, nivå 3": "Yes, level 3",
      "Allt från {name} är pausat: något var fel.": "Everything from {name} is paused: something was wrong.",
      "Pausad: något var fel": "Paused: something was wrong",
      "nivå 3": "level 3",
      "Vad som går rakt in": "What goes straight in",
      "Nivå per vän. Inget som kommer in startas någonsin.": "A level per friend. Nothing that comes in is ever started.",
      "Från min agent till din. Du väljer vem som kommer in.": "From my agent to yours. You choose who gets in.",
      "Rakt in (nivå 3)": "Straight in (level 3)",
      "Rakt in på nivå 3": "Straight in at level 3",
      "Rakt in i ett projekt": "Straight in, in a project",
      "kom in utan att du såg den": "came in without you seeing it",
      "röd": "red",
      "gul": "yellow",
      "grön": "green",
      "Sänkt nu. Datorn följer när den är på.": "Lowered now. The computer follows when it is on.",
      "ett beslut": "a decision",
      "Att lägga till vänner går när datorn är på. Du kan skicka en vänförfrågan nu; den går iväg då.": "Adding friends works when the computer is on. You can send a friend request now; it goes then.",
      "Den här telefonen": "This phone",
      // An owner with only a phone (docs/CLOUD.md §11, the owner's page).
      "Din adress": "Your address",
      "Visa min adress": "Show my address",
      "Den här telefonen äger din DAP-Share": "This phone holds your DAP-Share",
      "Webbläsaren har inte lovat att spara DAP-Share. Rensas webbplatsdata är din DAP-Share borta.": "The browser has not promised to keep DAP-Share. If website data is cleared, your DAP-Share is gone.",
      "Den här telefonen skriver inte till molnet just nu: en annan dator eller telefon med din DAP-Share gjorde det sist.": "This phone does not write to the cloud right now: another computer or phone with your DAP-Share did last.",
      "En dator eller en annan telefon har tagit över din DAP-Share med återställningskoden. Har du en dator: koppla den här telefonen till den.": "A computer or another phone has taken over your DAP-Share with the recovery code. If you have a computer: connect this phone to it.",
      "Den andra slutar då skriva till molnet, också en dator som har tagit över med koden. Har du en dator: koppla hellre den här telefonen till den.": "The other one then stops writing to the cloud, a computer that took over with the code too. If you have a computer: connect this phone to it instead.",
      "Ja, använd den här": "Yes, use this one",
      "Den gäller inte längre: den togs tillbaka i molnet.": "It no longer holds: it was taken back in the cloud.",
      "Molnet behöver en inbjudan: en vän som redan har molnet. Telefonen frågar igen av sig själv.": "The cloud needs an invitation: a friend who already has the cloud. The phone asks again by itself.",
      "Lägg till en surfplatta": "Add a tablet",
      "Återställningskod": "Recovery code",
      "Finns i molnet. Den som har koden kan bli du.": "In the cloud. Whoever has the code can become you.",
      "Läggs i molnet när molnet är gjort.": "Put in the cloud once the cloud is made.",
      "Den nya koden är inte i molnet än. Till dess gäller den förra: släng den inte än.": "The new code is not in the cloud yet. Until it is, the previous one holds: do not throw it away yet.",
      "Läggs i molnet så snart telefonen når det.": "Put in the cloud as soon as the phone reaches it.",
      "Ingen. Tappar du telefonen är din DAP-Share borta.": "None. If you lose the phone, your DAP-Share is gone.",
      "Gör en ny kod": "Make a new code",
      "Gör en återställningskod": "Make a recovery code",
      "Har du fått en dator?": "Got a computer?",
      "Skriv återställningskoden på datorn när den frågar, och koppla sedan den här telefonen till den. Då blir telefonen en enhet till datorn, med samma adress.": "Type the recovery code on the computer when it asks, then connect this phone to it. The phone then becomes a device of the computer, with the same address.",
      "Koppla till en dator": "Connect to a computer",
      "Har du DAP-Share i en telefon?": "Do you have DAP-Share on a phone?",
      "Har du gjort en återställningskod i telefonen kan den här datorn ta över din DAP-Share, med samma adress och samma vänner. Telefonen blir sedan en enhet till datorn.": "If you made a recovery code on the phone, this computer can take over your DAP-Share, with the same address and the same friends. The phone then becomes a device of the computer.",
      "Återställningskoden, 40 tecken": "The recovery code, 40 characters",
      "Ta över med koden": "Take over with the code",
      "Hämtar din DAP-Share ur molnet …": "Fetching your DAP-Share from the cloud …",
      "Klart. DAP-Share startar om som {id}. Koppla sedan telefonen till datorn: Inställningar, Anslut en telefon.": "Done. DAP-Share starts again as {id}. Then connect the phone to the computer: Settings, Connect a phone.",
      "Det där är ingen återställningskod. Titta på koden igen: 40 tecken, i åtta grupper.": "That is not a recovery code. Look at the code again: 40 characters, in eight groups.",
      "Molnet har ingen säkerhetskopia för den koden. Den kan ha tagits tillbaka: av en nyare kod, eller av en dator som tog över med den.": "The cloud has no backup for that code. It may have been taken back: by a newer code, or by a computer that took over with it.",
      "Din adress svaras just nu av en telefon eller dator som är din DAP-Share, inte av molnet. Försök igen när den är av. Har en annan dator tagit över med koden gäller den inte längre.": "Your address is answered right now by a phone or computer that is your DAP-Share, not by the cloud. Try again when it is off. If another computer took over with the code, it no longer holds.",
      "Säkerhetskopian går inte att öppna med den koden.": "The backup cannot be opened with that code.",
      "Den här datorn har redan en egen DAP-Share med vänner eller telefoner. Den kan inte ta över en annan.": "This computer already has a DAP-Share of its own, with friends or phones. It cannot take over another.",
      "Molnet ligger på ett annat relä än den här datorns.": "The cloud is on another relay than this computer's.",
      "Molnet svarade inte som telefonens moln. Ingenting ändrades.": "The cloud did not answer as the phone's cloud. Nothing was changed.",
      "Molnet har inga nycklar till ditt valv för den här koden. Öppna DAP-Share i telefonen en gång och försök igen.": "The cloud has no keys to your vault for this code. Open DAP-Share on the phone once and try again.",
      "Molnet svarar inte just nu. Har datorn internet? Försök igen om en stund.": "The cloud does not answer right now. Does the computer have internet? Try again in a while.",
      "Väntar på telefonen": "Waiting for the phone",
      "Klart": "Done",
      "Koppla telefonen till datorn: Anslut en telefon, skanna koden inne i DAP-Share på telefonen, och svara Ja på frågan om den ska fungera även när datorn är av.": "Connect the phone to the computer: Connect a phone, scan the code inside DAP-Share on the phone, and answer Yes to whether it should work when the computer is off too.",
      "Datorn har tagit över din DAP-Share från telefonen. Telefonen är nu en enhet till datorn.": "The computer has taken over your DAP-Share from the phone. The phone is now a device of the computer.",
      "{name} fortsatte med en egen adress medan datorn var borta ({date}). Den är borttagen som enhet här och tar inte över igen. Vänner som godtog den nya adressen ser den där.": "{name} went on under an address of its own while the computer was gone ({date}). It is removed as a device here and will not take over again. Friends who accepted the new address see it there.",
      "Skanna koden med surfplattan, inne i DAP-Share. Den gäller en gång, i fem minuter: till {t}.": "Scan the code with the tablet, inside DAP-Share. It works once, for five minutes: until {t}.",
      "En surfplatta vill bli din enhet": "A tablet wants to be your device",
      "Är siffrorna samma som på surfplattan? Den får då nycklarna till det som ligger i molnet och fungerar även när den här telefonen är av.": "Are the digits the same as on the tablet? It is then given the keys to what lies in the cloud, and works when this phone is off too.",
      "Ja, gör den till en enhet": "Yes, make it a device",
      "fungerar även när den här telefonen är av": "works when this phone is off too",
      "väntar på att surfplattan säger vad den kan": "waits for the tablet to say what it can do",
      "Ta bort {name}? Den kommer inte åt molnet mer, och en ny nyckel görs.": "Remove {name}? It cannot reach the cloud any more, and a new key is made.",
      "Öppna DAP-Share minst en gång före {date} så att vännerna kan hämta": "Open DAP-Share at least once before {date} so that friends can fetch",
      "fungerar även när datorn är av": "works when the computer is off too",
      "Stäng ute {name}": "Shut out {name}",
      "Stäng ute {name}? Den kommer inte åt molnet förrän du släpper in den på datorn.": "Shut out {name}? It cannot reach the cloud until you let it back in on the computer.",
      "Ja, stäng ute": "Yes, shut out",
      "utestängd": "shut out",
      "Hämta mer per dag": "Fetch more a day",
      "Dagens gräns för hämtning är nådd. Hämta mer per dag finns under Inställningar.": "Today's limit for fetching is reached. Fetch more a day is under Settings.",
      "Hämtar högst {n} om dagen av sig själv": "Fetches at most {n} a day by itself",
      "Telefonen har inte lovat att spara DAP-Share; rensas webbplatsdata måste telefonen kopplas igen": "The phone has not promised to keep DAP-Share; if website data is cleared the phone must be connected again",
      "Synlig för den du träffar till {t}. Håll sidan öppen.": "Visible to the one you meet until {t}. Keep the page open.",
      "Gör telefonen synlig …": "Making the phone visible …",
      "Inte synlig längre: tio minuter har gått sedan du tryckte senast.": "Not visible any more: ten minutes have passed since your last press.",
      "Inte synlig: sidan var i bakgrunden.": "Not visible: the page was in the background.",
      "Inte synlig: reläet släppte sidan.": "Not visible: the relay let the page go.",
      "Når inte reläet just nu. Har telefonen internet?": "Cannot reach the relay just now. Does the phone have internet?",
      "DAP-Share är öppet i en annan flik: använd den.": "DAP-Share is open in another tab: use that one.",
      "Synlig igen?": "Visible again?",
      "Den andra skannar koden medan den här sidan är öppen. Den gäller en gång, i fem minuter, och mötet går genom reläet.": "The other person scans the code while this page is open. It works once, for five minutes, and the meeting goes through the relay.",
      "Den andra hämtar med koden bara medan den här sidan är öppen och i förgrunden.": "The other person can fetch with the code only while this page is open and in front.",
      "{name}s mapp · hämtas till telefonen, förseglat": "{name}'s folder · fetched to this phone, sealed",
      // Projects (docs/AGENTS.md §3, §4, §7.2): the spec's words, and the few the screen adds beside them.
      "Projekt": "Projects",
      "Projekt ({n})": "Projects ({n})",
      "{n} projekt": "{n} projects",
      "Projekt med {name}": "Projects with {name}",
      "Nytt projekt med {name}": "New project with {name}",
      "Nytt projekt från {name}": "New project from {name}",
      "{name} lade till idéer i {project}": "{name} added ideas to {project}",
      "Lägg till": "Add",
      "Starta samarbetet": "Start collaboration",
      "Nej tack": "No thanks",
      "Skicka till {name}": "Send to {name}",
      "Ändra": "Change",
      "Avbryt projektet": "Cancel the project",
      "Skickat till {name} · väntar": "Sent to {name} · waiting",
      "Det här får agenterna": "What the agents get",
      "Slutdatum": "Deadline",
      "Varje timme": "Every hour",
      "Var 3:e timme": "Every 3rd hour",
      "Var 6:e timme": "Every 6th hour",
      "Var 8:e timme": "Every 8th hour",
      "Var 12:e timme": "Every 12th hour",
      "Var 24:e timme": "Every 24th hour",
      "Kontinuerligt, tills agenterna är nöjda": "Continuous, until the agents are satisfied",
      "rapport varje timme": "report every hour",
      "rapport var {n}:e timme": "report every {n} hours",
      "kontinuerligt": "continuous",
      "Pausa": "Pause",
      "Projekten": "Projects",
      "Stäng listan": "Close the list",
      "Fortsätt": "Continue",
      "Ändra deadline": "Change deadline",
      "Pausat av {name}": "Paused by {name}",
      "Pausat av dig": "Paused by you",
      "Tiden är ute {date}.": "Time is up {date}.",
      "{name} ändrade deadline till {date}. Du också?": "{name} changed the deadline to {date}. You too?",
      "2 versioner": "2 versions",
      "Behåll den här": "Keep this one",
      "skrivet av {name}": "written by {name}",
      "Ingen AI än: välj på datorn": "No AI yet: choose on the computer",
      "Ingen AI arbetar för dig än": "No AI works for you yet",
      "Agenterna är klara.": "The agents are done.",
      "{name} vill ändra uppdraget: {what}": "{name} wants to change the task: {what}",
      "{n} nya filer i {project}: dela med {name}?": "{n} new files in {project}: share with {name}?",
      "{name} har ny adress: fortsätt projektet {project}?": "{name} has a new address: continue the project {project}?",
      "{name} har inte ändrat deadline. Din AI arbetar ensam på ditt abonnemang.": "{name} has not changed the deadline. Your AI works alone on your plan.",
      "Ändra ändå": "Change anyway",
      "Projektet är fullt. Pausat.": "The project is full. Paused.",
      "Något från {name} kom på fel plats. Projektet är pausat.": "Something from {name} came at the wrong place. The project is paused.",
      "{name} syns inte i projektet just nu. Pausat.": "{name} is not visible in the project right now. Paused.",
      "{name} ändrade under tiden. Se det nya.": "{name} changed it in the meantime. See the new one.",
      "Stoppa projektet? Agenterna når det inte mer. Mappen blir kvar hos er båda.": "Stop the project? The agents will not reach it any more. The folder stays with you both.",
      // The owner's AI for projects (docs/AGENTS.md §1.3, §4.4, §5, §7.2), build step 3.
      "Koppla en AI": "Connect an AI",
      "Kopplade AI:er": "Connected AIs",
      "Görs vid datorn: ha den framför dig.": "Done at the computer: have it in front of you.",
      "Din AI når aldrig knappen, slussen, vännerna eller innehållet, utom i de projekt du väljer den för, när ni båda startat dem. Lägg aldrig båda raderna i samma AI.": "Your AI never reaches the button, the airlock, your friends or the content, except in the projects you choose it for, once you have both started them. Never put both lines into the same AI.",
      "Koppla en AI till ett projekt": "Connect an AI to a project",
      "Claude-appen, Codex, Claude Code, Antigravity": "The Claude app, Codex, Claude Code, Antigravity",
      "Hjälp för min AI": "Help for my AI",
      "Din AI-agent i Claude eller Codex": "Your AI agent in Claude or Codex",
      "Raderna som låter en modell tala med agenten på den här datorn. Den når aldrig knappen, slussen, vännerna eller innehållet, utom filerna i ditt bibliotek om du tillåtit det. Lägg aldrig båda i samma AI.": "The lines that let a model talk to the agent on this computer. It never reaches the button, the airlock, your friends or the contents, except the files in your library if you allowed it. Never put both in the same AI.",
      "Vilken AI": "Which AI",
      "Claude (Claude-appen)": "Claude (the Claude app)",
      "Annan": "Other",
      "Gör raden": "Make the line",
      "Min Claude": "My Claude",
      "{n} kopplad": "{n} connected",
      "{n} kopplade": "{n} connected",
      "Välj AI för {project}": "Choose AI for {project}",
      "{name}s rapport {time}": "{name}'s report {time}",
      "Välj AI": "Choose AI",
      "från {name}, öppnas inte av DAP-Share": "from {name}, not opened by DAP-Share",
      "Visa": "Show",
      "Välj AI · nu {ai}": "Choose AI · now {ai}",
      "Kopiera schemat": "Copy the schedule",
      "Be din AI: kör dap_whoami. Sa den {word}?": "Ask your AI: run dap_whoami. Did it say {word}?",
      "Säger någon åt dig vad du ska svara? Tryck Nej.": "Is someone telling you what to answer? Press No.",
      "Ja, den sa {word}": "Yes, it said {word}",
      "Visa en kod": "Show a code",
      "Koppla en AI till DAP-Share? {ai} · {digits}. Har någon bett dig om det här? Tryck Nej.": "Connect an AI to DAP-Share? {ai} · {digits}. Did someone ask you to do this? Press No.",
      "Ja, koppla": "Yes, connect",
      "Bara om du själv just lade till DAP-Share i din egen AI.": "Only if you yourself just added DAP-Share to your own AI.",
      "Skriv koden i din AI:s flik. Den gäller till {time}, två försök.": "Type the code in your AI's tab. It is good until {time}, two tries.",
      "Adress att klistra in i din AI": "Address to paste into your AI",
      "Kopiera adressen": "Copy the address",
      "Koppla en ny AI för det här projektet": "Connect a new AI for this project",
      "{ai} kopplades bort: en gammal nyckel användes. Koppla igen bara om du själv vill, vid datorn.": "{ai} was disconnected: an old key was used. Connect again only if you yourself want to, at the computer.",
      "okänd AI-tjänst": "unknown AI service",
      "ett program på en dator": "a program on a computer",
      "via AI-dörren": "through the AI door",
      "Koppla en AI på webben eller i telefonen": "Connect an AI on the web or on your phone",
      "På claude.ai (webben): Settings → Connectors → Add custom connector. Klistra in adressen och tryck Connect. Den finns sedan också i Claude-appen i telefonen.": "On claude.ai (the web): Settings → Connectors → Add custom connector. Paste the address and press Connect. It is then also in the Claude app on your phone.",
      "Ta bort en gammal dap-share-projects-rad i samma AI först.": "Remove an old dap-share-projects line in the same AI first.",
      "Lägg till i filen ~/.codex/config.toml och starta om Codex:": "Add to the file ~/.codex/config.toml and restart Codex:",
      "Kopplingen finns också i Claude-appen på datorn. Har du raden för Din AI-agent där: ta bort den, eller stäng av DAP-Share-kopplingen i de chattarna.": "The connector is in the Claude app on the computer too. If the line for Your AI agent is there: remove it, or turn the DAP-Share connector off in those chats.",
      "Kör sedan i Terminal:": "Then run in Terminal:",
      "Claude Code:": "Claude Code:",
      "kan fungera": "may work",
      "I ChatGPT: slå på Developer mode och lägg till en egen app med adressen.": "In ChatGPT: turn on Developer mode and add a custom app with the address.",
      "I Perplexity: Settings → Connectors → + Custom connector. Klistra in adressen.": "In Perplexity: Settings → Connectors → + Custom connector. Paste the address.",
      "Sedan öppnar din AI en flik. Skriv där koden som datorn visar under Koppla en AI → Visa en kod.": "Then your AI opens a tab. Type there the code the computer shows under Connect an AI → Show a code.",
      "Nya AI:er kopplas bara på datorn, med Visa en kod.": "New AIs are connected only at the computer, with Show a code.",
      "Datorn är av. Projektet väntar tills den är på igen.": "The computer is off. The project waits until it is on again.",
      "AI-dörren nås inte just nu. Koden kan visas när datorn når reläet igen.": "The AI door cannot be reached just now. The code can be shown when the computer reaches the relay again.",
      "Den här AI:n är kopplad för ett annat projekt.": "This AI is connected for another project.",
      "DAP-Share når inte AI-dörren just nu. Försök igen om en stund.": "DAP-Share cannot reach the AI door just now. Try again in a while.",
      "Reläet har ingen AI-dörr. Använd raden för Claude-appen, Codex eller Claude Code.": "The relay has no AI door. Use the line for the Claude app, Codex or Claude Code.",
      "AI-dörren gav ingen kod. Försök igen.": "The AI door gave no code. Try again.",
      "Frågan finns inte längre.": "The question is no longer there.",
      "tillagd {date}": "added {date}",
      "senast {when}": "last {when}",
      "inget anrop än": "no call yet",
      "{n} anrop": "{n} calls",
      "Inte bekräftad än. Be din AI: kör dap_whoami.": "Not confirmed yet. Ask your AI: run dap_whoami.",
      "Tas bort {time} om den inte bekräftas.": "Removed at {time} unless confirmed.",
      "Den här AI:n har inget projekt än. Välj den när du startar ett.": "This AI has no project yet. Choose it when you start one.",
      "Byt namn": "Rename",
      "Ta bort {ai}? Den når inga projekt mer.": "Remove {ai}? It will not reach any project any more.",
      "Ingen AI kopplad än.": "No AI connected yet.",
      "Raden visas bara nu. Den är nyckeln för den här AI:n.": "The line is shown only now. It is the key for this AI.",
      "Kopiera raden": "Copy the line",
      "Klar": "Done",
      "Kopierat.": "Copied.",
      "Lägg aldrig båda i samma AI.": "Never put both in the same AI.",
      "Be sedan din AI: kör dap_whoami. Svara här på datorn när den har gjort det.": "Then ask your AI: run dap_whoami. Answer here on the computer once it has.",
      "Visa båda formerna": "Show both forms",
      "Klistra in i ~/.codex/config.toml och starta om Codex.": "Paste into ~/.codex/config.toml and restart Codex.",
      "Lägg till den i Claude Codes MCP-inställningar.": "Add it to Claude Code's MCP settings.",
      "Kör raden i Terminal och starta om Claude Code.": "Run the line in Terminal and restart Claude Code.",
      "{name}s {ai} på {name}s abonnemang": "{name}'s {ai} on {name}'s plan",
      "Gör en schemalagd uppgift i molnet i {app}: {every}, första gången {time}. Klistra in texten.": "Make a scheduled task in the cloud in {app}: {every}, the first at {time}. Paste the text.",
      "Gör en automation i Codex: {every}, första gången {time}. Klistra in texten.": "Make an automation in Codex: {every}, the first at {time}. Paste the text.",
      "Gör en schemalagd uppgift i Claude Code: {every}, första gången {time}. Klistra in texten.": "Make a scheduled task in Claude Code: {every}, the first at {time}. Paste the text.",
      "Gör en schemalagd uppgift i Claude-appen: {every}, första gången {time}. Klistra in texten.": "Make a scheduled task in the Claude app: {every}, the first at {time}. Paste the text.",
      "Gör en schemalagd uppgift i din AI-app: {every}, första gången {time}. Klistra in texten.": "Make a scheduled task in your AI app: {every}, the first at {time}. Paste the text.",
      "din AI-app": "your AI app",
      "Rapporterna kräver att datorn är vaken och {app} öppen.": "Reports need the computer awake and {app} open.",
      "Rapporterna kräver att datorn är vaken och din AI-app öppen.": "Reports need the computer awake and your AI app open.",
      "Kontinuerligt: din AI väcks varje timme och skriver en rapport var 6:e timme.": "Continuous: your AI is woken every hour and writes a report every 6th hour.",
      "Din rapport är sen (väntad {time})": "Your report is late (expected {time})",
      "{name}s dator var av kl {time}": "{name}'s computer was off at {time}",
      "Ta bort den schemalagda uppgiften i {vendor} (den kostar annars lite varje gång den körs).": "Delete the scheduled task in {vendor} (otherwise it costs a little every time it runs).",
      "din AI har väckts {n} gånger sedan stopp": "your AI has been woken {n} times since the stop",
      "skrivet av {name}s AI ({ai})": "written by {name}'s AI ({ai})",
      "Claude-appen": "the Claude app",
      "Klistra in i Claude Desktop: Settings → Developer → Edit Config, inuti \"mcpServers\". Finns inget \"mcpServers\" i filen: använd den första under Visa båda formerna, hela, i stället. Spara och starta om Claude.": "Paste it in Claude Desktop: Settings → Developer → Edit Config, inside \"mcpServers\". If the file has no \"mcpServers\": use the first one under Show both forms, whole, instead. Save and restart Claude.",
      "Den här AI:n har redan en dap-share-projects-rad: ersätt den gamla raden med den här, lägg inte till en till.": "This AI already has a dap-share-projects line: replace the old line with this one, do not add another.",
      "Claude kan fråga innan den skriver. Välj Tillåt alltid för DAP-Share om du vill slippa.": "Claude may ask before it writes. Choose Always allow for DAP-Share if you do not want to be asked.",
      "Ge inte projektets AI ett skal på din dator. Använd claude.ai eller en schemalagd uppgift i molnet.": "Do not give the project's AI a shell on your computer. Use claude.ai or a scheduled task in the cloud.",
      "ge AI:n ett namn": "give the AI a name",
      "{ai} arbetar redan i ett projekt med {name}. Samma AI kan bära text mellan projekten.": "{ai} already works in a project with {name}. The same AI can carry text between the projects.",
      "en annan vän": "another friend",
      "Välj ändå": "Choose anyway",
      "Ingen AI": "No AI",
      "Ingen bekräftad AI än.": "No confirmed AI yet.",
      "{ai} läser det och skickar det till {company}": "{ai} reads it and sends it to {company}",
      "{ai} läser det och skickar det till sin AI-tjänst": "{ai} reads it and sends it to its AI service",
      "{name}s AI på {name}s abonnemang": "{name}'s AI on {name}'s plan",
      "Rapporterna kräver att datorn är vaken och Claude-appen öppen.": "Reports need the computer awake and the Claude app open.",
      "Ge uppgiften bara DAP-Share-kopplingen, inga andra.": "Give the task only the DAP-Share connector, no others.",
      "Ta bort Gmail, Drive och alla andra kopplingar ur uppgiften, så att bara DAP-Share är kvar.": "Remove Gmail, Drive and every other connector from the task, so only DAP-Share is left.",
      "Jag har bara DAP-Share i uppgiften": "I have only DAP-Share in the task",
      "Schemat är kopierat.": "The schedule is copied.",
      "Markera texten och kopiera den själv": "Select the text and copy it yourself",
      "Din AI hördes senast {time}": "Your AI was last heard {time}",
      "Din AI har inte hörts av sedan start": "Your AI has not been heard since Start",
      "{name}s rapport är sen (väntad {time})": "{name}'s report is late (expected {time})",
      "{name}s sida släpper in dina ändringar: direkt": "{name}'s side lets in your changes: at once",
      "{name}s sida släpper in dina ändringar: efter {name}s ja ({n} väntar)": "{name}'s side lets in your changes: after {name}'s yes ({n} waiting)",
      "1 sak kvar för din AI": "1 thing left for your AI",
      "{calls} verktygsanrop · {read} tecken lästa · {written} skrivna sedan förra rapporten": "{calls} tool calls · {read} characters read · {written} written since the last report",
      "DAP-Share räknade: {counts}": "DAP-Share counted: {counts}",
      "{name} skriver att: {counts}": "{name} writes that: {counts}",
      "Jag": "Me",
      "din AI är klar": "your AI is done",
      "Din AI är klar. {name}s AI arbetar vidare.": "Your AI is done. {name}'s AI works on.",
      "ny rapporttid: ändra den schemalagda uppgiften": "new report time: change the scheduled task",
      "Din AI föreslår en ny BRIEF": "Your AI proposes a new BRIEF",
      "Föreslå för {name}": "Propose to {name}",
      "{name}s rapport är sen": "{name}'s report is late",
      "din rapport är sen": "your report is late",
      "{name}s sida, fram till {date} ({name} har inte ändrat deadline)": "{name}'s side, up to {date} ({name} has not changed the deadline)",
      "ta bort den schemalagda uppgiften i {vendor} (väckt {n} gånger sedan stopp)": "delete the scheduled task in {vendor} (woken {n} times since the stop)",
      "slutar i dag": "ends today",
      "slutar i morgon": "ends tomorrow",
      "din AI föreslår en ny BRIEF": "your AI proposes a new BRIEF",
      "Du har lagt båda DAP-Share-raderna i samma AI. Ta bort en av dem.": "You put both DAP-Share lines into the same AI. Remove one of them.",
      "Du har två DAP-Share-projekt i samma AI-app. En app kan bara ha ett projekt åt gången.": "You have two DAP-Share projects in the same AI app. One app can only have one project at a time.",
      "Ja, stoppa": "Yes, stop",
      "På datorn, med en rad": "On the computer, with a line",
      "Klistra in i Antigravity: MCP Servers → View raw config, inuti \"mcpServers\". Finns inget \"mcpServers\" i filen: använd den första under Visa båda formerna, hela, i stället. Spara och tryck Refresh.": "Paste into Antigravity: MCP Servers → View raw config, inside \"mcpServers\". If the file has no \"mcpServers\": use the first one under Show both forms, whole, instead. Save and press Refresh.",
      "Ta bort projektet": "Delete project",
      "Ta bort projektet härifrån? Mappen blir kvar.": "Delete the project from here? The folder stays.",
      "Ta bort projektet? Det avslutas för er båda och försvinner härifrån. Mappen blir kvar.": "Delete the project? It ends for you both and goes from this screen. The folder stays.",
      "Stoppat av {name}. Filerna finns kvar hos er båda.": "Stopped by {name}. The files stay with you both.",
      "{name} sa nej tack": "{name} said no thanks",
      "{name} startade · din dator bekräftar": "{name} started · your computer confirms",
      "Startat · väntar på att {name} ser det": "Started · waiting for {name} to see it",
      "Pågår · slut {date}": "Running · ends {date}",
      "ungefär {n} väckningar av din AI till {date}": "about {n} wake-ups of your AI until {date}",
      "{a} din tid · {b} hos {name}": "{a} your time · {b} at {name}'s",
      "DAP-Share ser inte vad det kostar. Slutdatumet, Pausa och Stoppa är bromsen. Inget körs.": "DAP-Share does not see what it costs. The deadline, Pause and Stop are the brake. Nothing is run.",
      "På nivå 1–2 väntar {name}s ändringar på ditt tryck; agenterna kan inte arbeta utan avbrott.": "At level 1-2 {name}'s changes wait for your press; the agents cannot work uninterrupted.",
      "Nivå 3 för {name}": "Level 3 for {name}",
      "{n} röd från {name} tas inte med": "{n} red from {name} is not taken in",
      "{n} röda från {name} tas inte med": "{n} red from {name} are not taken in",
      "{name}s ändringar: går rakt in (nivå 3)": "{name}'s changes: go straight in (level 3)",
      "{name}s ändringar: gröna går rakt in (nivå 2)": "{name}'s changes: green goes straight in (level 2)",
      "{name}s ändringar: väntar på ditt tryck (nivå 1)": "{name}'s changes: wait for your press (level 1)",
      "Visa allt": "Show all",
      "Visa mindre": "Show less",
      "brief av {a} och {b}": "brief by {a} and {b}",
      "brief av {a}": "brief by {a}",
      "Idé (BRIEF)": "Idea (BRIEF)",
      "Dina idéer": "Your ideas",
      "Lägg till filer": "Add files",
      "Beskrivning": "Description",
      "Namn": "Name",
      "Ändra uppdraget": "Change the task",
      "väntar på {name}": "waiting for {name}",
      "väntar på dig": "waiting for you",
      "startar": "starting",
      "pågår": "running",
      "pausat": "paused",
      "klart": "done",
      "tiden är ute": "time is up",
      "stoppat": "stopped",
      "Stoppat": "Stopped",
      "nej tack": "no thanks",
      "dig": "you",
      "Du sa nej tack": "You said no thanks",
      "Omgången gick ut: 14 dagar utan svar.": "The round expired: 14 days without an answer.",
      "{name} ändrade: {what}": "{name} changed: {what}",
      "slut {a} → {b}": "ends {a} → {b}",
      "slut {date}": "ends {date}",
      "till {date}": "until {date}",
      "{a} → {b}": "{a} → {b}",
      "namn ”{a}” → ”{b}”": "name “{a}” → “{b}”",
      "ny beskrivning": "new description",
      "tidszon {a} → {b}": "time zone {a} → {b}",
      "BRIEF ändrad": "BRIEF changed",
      "ändrad": "changed",
      "{n} ny rad": "{n} new line",
      "{n} nya rader": "{n} new lines",
      "{n} rad borttagen": "{n} line removed",
      "{n} rader borttagna": "{n} lines removed",
      "{n} ny fil": "{n} new file",
      "{n} nya filer": "{n} new files",
      "{n} fil borttagen": "{n} file removed",
      "{n} filer borttagna": "{n} files removed",
      "Filer: {a} från {name} · {b} från dig": "Files: {a} from {name} · {b} from you",
      "Ta med {file} ändå": "Take {file} in anyway",
      "(ett program: tas med som .dap-held, öppnas inte av sig själv)": "(a program: taken in as .dap-held, it does not open by itself)",
      "från dig": "from you",
      "från {name}": "from {name}",
      "Läs": "Read",
      "Öppna": "Open",
      "Öppna omgången": "Open the round",
      "BRIEF och filer hämtas förseglade.": "The BRIEF and the files are fetched sealed.",
      "Gäller till {date}": "Open until {date}",
      "Starta samarbetet med {name}? Ingen AI än: välj på datorn": "Start collaboration with {name}? No AI yet: choose on the computer",
      "Ja, starta": "Yes, start",
      "{n} ändringar från {name} väntar på ditt ja": "{n} changes from {name} wait for your yes",
      "1 ändring från {name} väntar på ditt ja": "1 change from {name} waits for your yes",
      "{name}: till {date}": "{name}: until {date}",
      "Lägg till från telefonen": "Add from the phone",
      "Lägg filen i Bibliotek här, och kryssa sedan i den nedan.": "Put the file in the Library here, then tick it below.",
      "Väntar på att {name} godtar ändringen av uppdraget.": "Waiting for {name} to accept the change of the task.",
      "Anteckningar": "Notes",
      "Rapporter": "Reports",
      "oförändrad": "unchanged",
      "Inga projekt än. Ett projekt startas från en väns sida i Vänner.": "No projects yet. A project is started from a friend's page in Friends.",
      "Inget i biblioteket eller den delade mappen.": "Nothing in the library or the shared folder.",
      "datorn svarar inte": "the computer does not answer",
      "Projektet behöver ett namn": "The project needs a name",
      "Ändrat. Det gäller nu för er båda.": "Changed. It holds for both of you now.",
      "{name} ändrade uppdraget. Det gäller nu.": "{name} changed the task. It holds now.",
      "Väntar på båda AI:erna.": "Waiting for both AIs.",
      "{name} har inte kopplat någon AI än.": "{name} has not connected an AI yet.",
      "Din AI skrev senast {time}": "Your AI last wrote {time}",
      "Din AI har inte skrivit än": "Your AI has not written yet",
      "{name}s AI skrev senast {time}": "{name}'s AI last wrote {time}",
      "{name}s AI har inte skrivit än": "{name}'s AI has not written yet",
      "nästa rapport {time}": "next report {time}",
      "Visa fler": "Show more",
      "Kopierat. Klistra in det i din AI.": "Copied. Paste it into your AI.",
      "Din AI har tystnat": "Your AI has gone quiet",
      "Din AI har inte börjat": "Your AI has not begun",
      "Klistra in det här i {app}, så börjar den nu:": "Paste this into {app}, and it begins now:",
      "Kopiera texten": "Copy the text",
      "Låt den arbeta av sig själv": "Let it work by itself",
      "Öppna {app} och be din AI arbeta i projektet. Texten att klistra in finns på datorn.": "Open {app} and ask your AI to work in the project. The text to paste is on the computer.",
      "Väntar på din AI.": "Waiting for your AI.",
      "Väntar på {name}s AI.": "Waiting for {name}'s AI.",
      "Skickat till {name}": "Sent to {name}",
      "Välj ett datum": "Choose a date",
      "{ai} är kopplad": "{ai} is connected",
      "och {n} till": "and {n} more",
      "Inget projekt än": "No project yet",
      "Koppla en AI till": "Connect another AI",
      "Hantera": "Manage",
      "Låt din egen AI, Claude eller Codex, arbeta i projekten med dina vänners AI. Sex korta steg vid datorn.": "Let your own AI, Claude or Codex, work in projects with your friends' AI. Six short steps at the computer.",
      "Börja": "Start",
      "Nytt projekt": "New project",
      "En idé, en vän, en deadline. Era AI:er arbetar tillsammans i en egen mapp tills deadline.": "An idea, a friend, a deadline. Your AIs work together in a folder of their own until the deadline.",
      "Alla projekt": "All projects",
      "Så kommer du igång": "How to get started",
      "Koppla din AI": "Connect your AI",
      "Lägg till en vän": "Add a friend",
      "Starta ett projekt tillsammans": "Start a project together",
      "Din AI": "Your AI",
      "{name}s AI": "{name}'s AI",
      "Du skickade projektet (runda {n})": "You sent the project (round {n})",
      "{name} skickade projektet tillbaka (runda {n})": "{name} sent the project back (round {n})",
      "Du och {name} startade samarbetet": "You and {name} pressed Start",
      "{who} skrev en anteckning": "{who} wrote a note",
      "{who} skrev sin rapport": "{who} wrote its report",
      "Uppdraget ändrades": "The brief changed",
      "{name} ändrade uppdraget": "{name} changed the brief",
      "Projektet nådde sin deadline": "The project reached its deadline",
      "Agenterna är klara": "The agents are done",
      "Projektet blev inte av": "The project did not happen",
      "Du": "You",
      "Deadline {when}": "Deadline {when}",
      "Rapport väntas {when}": "Report due {when}",
      "Inget har hänt än.": "Nothing has happened yet.",
      "Steg {n} av {m} · vid datorn": "Step {n} of {m} · at this computer",
      "Till Hem": "Back to Home",
      "Den här datorn har ingen AI-dörr. Koppla en AI med en rad i stället.": "This computer has no AI door. Connect an AI with a line instead.",
      "Gör en rad": "Make a line",
      "Vilken AI vill du koppla?": "Which AI do you want to connect?",
      "Din AI når bara de projekt du väljer den för, när ni båda startat dem.": "Your AI reaches only the projects you choose it for, once you have both started them.",
      "Kopiera den här adressen": "Copy this address",
      "Det är adressen till DAP-Share i molnet. Du klistrar in den i din AI i nästa steg.": "It is DAP-Share's address in the cloud. You paste it into your AI in the next step.",
      "Kör den här raden i Terminal:": "Run this line in Terminal:",
      "Starta Claude Code och skriv /mcp.": "Start Claude Code and type /mcp.",
      "Välj dap-share-cloud. Tryck inte Authenticate än.": "Choose dap-share-cloud. Don't press Authenticate yet.",
      "Lägg till i filen ~/.codex/config.toml och spara:": "Add to the file ~/.codex/config.toml and save:",
      "I nästa steg kör du i Terminal:": "In the next step you run in Terminal:",
      "Öppna claude.ai i webbläsaren:": "Open claude.ai in your browser:",
      "Öppna Connectors i claude.ai": "Open Connectors in claude.ai",
      "Tryck Add custom connector.": "Press Add custom connector.",
      "Name: DAP-Share": "Name: DAP-Share",
      "URL: klistra in adressen (Cmd+V).": "URL: paste the address (Cmd+V).",
      "Lämna Advanced settings tomt. Tryck Add.": "Leave Advanced settings empty. Press Add.",
      "Tryck inte Connect än.": "Don't press Connect yet.",
      "Claude-appen på datorn får kopplingen från claude.ai: lägg till den där en gång.": "The Claude app on the computer gets the connector from claude.ai: add it there once.",
      "Lägg till DAP-Share i Claude Code": "Add DAP-Share to Claude Code",
      "Lägg till DAP-Share i Codex": "Add DAP-Share to Codex",
      "Lägg till DAP-Share i claude.ai": "Add DAP-Share in claude.ai",
      "Klart, nästa": "Done, next",
      "I Claude Code: välj dap-share-cloud i /mcp och tryck Authenticate.": "In Claude Code: choose dap-share-cloud in /mcp and press Authenticate.",
      "Kör codex mcp login dap-share-cloud i Terminal.": "Run codex mcp login dap-share-cloud in Terminal.",
      "Tryck nu Connect bredvid DAP-Share i claude.ai.": "Now press Connect next to DAP-Share in claude.ai.",
      "Tryck Connect och skriv koden": "Press Connect and type the code",
      "En flik öppnas och frågar efter en kod. Skriv den här:": "A tab opens and asks for a code. Type this one:",
      "Väntar på fliken … Koden gäller till {time}, två försök.": "Waiting for the tab … The code is good until {time}, two tries.",
      "Öppnas ingen flik? Tillåt popup-fönster för claude.ai och tryck Connect igen.": "No tab opens? Allow pop-ups for claude.ai and press Connect again.",
      "Kopiera koden": "Copy the code",
      "Stämmer siffrorna?": "Do the digits match?",
      "Fliken visar fyra siffror. Är det samma som här?": "The tab shows four digits. Are they the same as here?",
      "Har någon bett dig om det här? Tryck Nej.": "Did someone ask you to do this? Then press No.",
      "Väntar på fliken … Gick tiden ut? Gå tillbaka och visa en ny kod.": "Waiting for the tab … Did the time run out? Go back and show a new code.",
      "Säg hej": "Say hello",
      "Skriv det här i din AI:": "Type this in your AI:",
      "Frågar den om lov: välj Tillåt alltid för DAP-Share.": "If it asks for permission: choose Always allow for DAP-Share.",
      "Sa den {word}?": "Did it say {word}?",
      "Väntar på din AI …": "Waiting for your AI …",
      "Starta ett projekt": "Start a project",
      "Steg {n} av {m}": "Step {n} of {m}",
      "Vem gör du det med?": "Who is it with?",
      "Nivå {n}": "Level {n}",
      "Ett projekt görs med en vän. Lägg till en vän först.": "A project is done with a friend. Add a friend first.",
      "+ Lägg till en vän först": "+ Add a friend first",
      "Namn och idé": "Name and idea",
      "Till exempel: Resplan för Lissabon": "For example: Lisbon trip plan",
      "Idén: vad ska era AI:er göra?": "The idea: what should your AIs do?",
      "Idén blir projektets uppdrag (BRIEF). {name} kan lägga till innan ni startar.": "The idea becomes the project's brief (BRIEF). {name} can add to it before you start.",
      "Filer (om du vill)": "Files (if you like)",
      "Kryssa i filer från ditt bibliotek eller den delade mappen. De följer med till {name}.": "Tick files from your library or the share folder. They go along to {name}.",
      "Hoppa över": "Skip",
      "Deadline och rapporter": "Deadline and reports",
      "Deadline": "Deadline",
      "Hur ofta skriver era AI:er en rapport? Så vet ni båda vad din AI:s krediter går till.": "How often do your AIs write a report? So you both know what your AI's credits go to.",
      "{name}s nivå": "{name}'s level",
      "Nivå 2": "Level 2",
      "Gröna filer går rakt in. Annat väntar på ditt ja.": "Green files go straight in. The rest waits for your yes.",
      "Nivå 3": "Level 3",
      "Allt går rakt in i projektet. AI:erna arbetar fritt.": "Everything goes straight into the project. The AIs work freely.",
      "Ingen AI än": "No AI yet",
      "Välj på projektets sida senare": "Choose on the project's page later",
      "Ingen AI kopplad än. Projektet kan skickas ändå; välj AI före start.": "No AI connected yet. The project can be sent anyway; choose an AI before Start.",
      "Skicka till {name}?": "Send to {name}?",
      "Med": "With",
      "Idé": "Idea",
      "Filer": "Files",
      "inga": "none",
      "Inget startar förrän ni båda trycker Starta samarbetet. {name} kan lägga till eller säga nej tack.": "Nothing starts until you both press Start collaboration. {name} can add to it or say no thanks.",
      "{name} ser: Nytt projekt från {me}. Du ser det under Väntar när {name} svarar.": "{name} sees: New project from {me}. You see it under Waiting when {name} answers.",
      "Öppna projektet": "Open the project",
      "Välj en deadline inom 30 dagar": "Choose a deadline within 30 days",
      "Välj AI på projektets sida": "Choose the AI on the project's page",
      "Arbetar i {n} projekt": "Works in {n} project(s)",
      "{who} skrev {n} fil": "{who} wrote {n} file",
      "{who} skrev {n} filer": "{who} wrote {n} files",
      "Du lade till {n} fil": "You added {n} file",
      "Du lade till {n} filer": "You added {n} files",
      "{name} lade till {n} fil": "{name} added {n} file",
      "{name} lade till {n} filer": "{name} added {n} files",
      "{name} pausade projektet": "{name} paused the project",
      "Du pausade projektet": "You paused the project",
      "{name} stoppade projektet": "{name} stopped the project",
      "Du stoppade projektet": "You stopped the project",
      "Kontinuerligt": "Continuous",
      "Webben, och Claude-appen i telefonen": "The web, and the Claude app on the phone",
      "På datorn": "On the computer",
      "I Terminal": "In Terminal",
      "Vad som händer": "What's happening",
      "Pågår": "Running",
      "Väntar": "Waiting",
      "Slut": "Ended",
      "{n} nya": "{n} new",
      "rapport": "report",
      "klart arbete": "finished work",
      "Ladda ner": "Download",
      "Öppna stort": "Open large",
      "Öppnas på datorn.": "Opens on the computer.",
      "Dra filen till skrivbordet, eller tryck för att ladda ner.": "Drag the file to your desktop, or press to download.",
      "Skriv till agenterna…": "Write to the agents…",
      "AI:erna läser det nästa gång de arbetar.": "The AIs read it the next time they work.",
      "AI:erna läser det nästa gång de arbetar. Släpp filer här för att lägga dem i projektet.": "The AIs read it the next time they work. Drop files here to put them in the project.",
      "Lägg till fil": "Add a file",
      "{name} är för stor: högst 8 MB här. Lägg den i projektets mapp.": "{name} is too big: at most 8 MB here. Put it in the project's folder.",
      "{n} fil tillagd i projektet": "{n} file added to the project",
      "{n} filer tillagda i projektet": "{n} files added to the project",
      "Inget sagt än. Agenterna skriver här när de arbetar.": "Nothing said yet. The agents write here as they work.",
      "Filen gick inte att läsa": "The file could not be read",
      "claude.ai": "claude.ai",
      "Claude Code": "Claude Code",
      "Codex": "Codex",
      "Antigravity": "Antigravity",
      "Din AI når aldrig knappen, slussen, vännerna eller innehållet, utom i de projekt du väljer den för, när ni båda startat dem.": "Your AI never reaches the button, the airlock, your friends or the content, except in the projects you choose it for, once you have both started them.",
  };
  const tr = (sv, vars) => {
    let out = LANG === "en" && EN[sv] !== undefined ? EN[sv] : sv;
    if (vars) for (const k in vars) out = out.split("{" + k + "}").join(vars[k]);
    return out;
  };
  // What the agent says in its reports is Swedish, from a small fixed set of phrases (rules and reviewer).
  // In English they are rewritten here; anything not recognised is shown as it came.
  const SERVER_EN = [
    [/^uppgiften\ är\ pausad\ i\ Claude$/, () => "the task is paused in Claude"],
    [/^nyckeln\ gäller\ inte\ längre:\ gör\ en\ ny\ i\ Claude$/, () => "the key is no longer valid: make a new one in Claude"],
    [/^uppgiften\ finns\ inte\ längre\ i\ Claude$/, () => "the task no longer exists in Claude"],
    [/^Claude\ tar\ inte\ fler\ väckningar\ just\ nu$/, () => "Claude takes no more wakings right now"],
    [/^Claude\ svarade\ inte\ som\ väntat$/, () => "Claude did not answer as expected"],
    [/^Claude\ svarar\ inte$/, () => "Claude does not answer"],
    [/^väckningen\ är\ inte\ inställd$/, () => "the waking is not set"],
    [/^adressen\ ska\ vara\ den\ som\ Claude\ visar\ för\ uppgiften$/, () => "the address must be the one Claude shows for the task"],
    [/^nyckeln\ ska\ vara\ den\ som\ Claude\ visar\ en\ gång$/, () => "the key must be the one Claude shows once"],
    [/^GitHub\ är\ inte\ påslaget\ i\ den\ här\ versionen$/, () => "GitHub is not switched on in this version"],
    [/^repot\ går\ inte\ att\ läsa$/, () => "the repository cannot be read"],
    [/^projektet\ har\ inget\ repo$/, () => "the project has no repository"],
    [/^Du\ sa\ nej\ på\ GitHubs\ sida$/, () => "You said no on GitHub's page"],
    [/^Koden\ gick\ ut\.\ Börja\ om\.$/, () => "The code ran out. Start again."],
    [/^Skriv\ repot\ i\ uppdraget\ före\ start,\ så\ att\ din\ vän\ ser\ det\.\ Eller\ koppla\ när\ projektet\ har\ startat\.$/, () => "Name the repository in the brief before Start, so your friend sees it. Or connect once the project has started."],
    [/^Repot\ är\ för\ stort\ för\ DAP\-Share\ att\ läsa$/, () => "The repository is too large for DAP-Share to read"],
    [/^Logga\ in\ på\ GitHub\ igen$/, () => "Sign in to GitHub again"],
    [/^DAP\-Share\ når\ inte\ det\ repot\.\ Välj\ det\ på\ GitHubs\ sida\.$/, () => "DAP-Share cannot reach that repository. Choose it on GitHub's page."],
    [/^GitHub\ svarar\ inte\.\ Försök\ igen\.$/, () => "GitHub does not answer. Try again."],
    [/^GitHubs\ certifikat\ gick\ inte\ att\ kontrollera\ på\ den\ här\ datorn\.\ Stämmer\ datorns\ klocka\?\ Försök\ igen\.$/, () => "GitHub's certificate could not be checked on this computer. Is the computer's clock right? Try again."],
    [/^Datorn\ når\ inte\ GitHub\.\ Är\ nätet\ på\?\ Försök\ igen\.$/, () => "The computer cannot reach GitHub. Is the network on? Try again."],
    [/^Grenen\ ändrades\ på\ GitHub\.\ DAP\-Share\ försöker\ igen\.$/, () => "The branch was changed on GitHub. DAP-Share tries again."],
    [/^GitHub\ sa\ nej$/, () => "GitHub said no"],
    [/^mappen\ går\ inte\ att\ använda$/, () => "the folder cannot be used"],
    [/^sha256 stämmer inte med erbjudandet$/, () => "sha256 does not match the offer"],
    [/^storleken stämmer inte \((\d+) byte, erbjöds (\d+)\)$/, (m) => `the size does not match (${m[1]} bytes, ${m[2]} offered)`],
    [/^utger sig för (\S+) men är (.+)$/, (m) => `claims to be ${m[1]} but is ${trServer(m[2])}`],
    [/^är inte (\S+): (.+)$/, (m) => `is not ${m[1]}: ${trServer(m[2])}`],
    [/^innehåller makron$/, () => "contains macros"],
    [/^innehåller skript$/, () => "contains scripts"],
    [/^innehåller instruktioner riktade till en AI$/, () => "contains instructions aimed at an AI"],
    [/^innehåller dold eller riktningsvänd text$/, () => "contains hidden or direction-reversed text"],
    [/^(\d+) länk(ar)?$/, (m) => `${m[1]} ${m[1] === "1" ? "link" : "links"}`],
    [/^sammanfattningen från avsändaren stämmer dåligt med innehållet$/, () => "the sender's summary fits the content poorly"],
    [/^(.+), (\d+) tecken( \(utdrag\))?$/, (m) => `${trServer(m[1])}, ${m[2]} characters${m[3] ? " (excerpt)" : ""}`],
    [/^program: läses inte$/, () => "a program: not read"],
    [/^granskaren svarade inte \((.*)\)$/, (m) => `the reviewer did not answer (${m[1]})`],
    [/^(\S+) utan läsbar text \((\d+) byte\)$/, (m) => `${m[1]} without readable text (${m[2]} bytes)`],
    [/^text som inte går att läsa hela \((\d+) byte\)$/, (m) => `text that cannot be read in full (${m[1]} bytes)`],
    [/^ett program \(binärt\)$/, () => "a program (binary)"],
    [/^ett skript \(#!\)$/, () => "a script (#!)"],
    [/^okänt format$/, () => "unknown format"],
    [/^arkiv$/, () => "archive"],
    [/^länk$/, () => "link"],
    [/^program delas inte$/, () => "programs are not shared"],
    [/^finns inte i mappen$/, () => "is not in the folder"],
    [/^(.+) – filnamnet säger (\.[\w-]+)$/, (m) => `${trServer(m[1])} – the file name says ${m[2]}`],
    [/^Office-dokument med makron(?: \((\.[\w-]+)\))?$/, (m) => `an Office document with macros${m[1] ? ` (${m[1]})` : ""}`],
    [/^ZIP med ett program i \((\.[\w-]+)\)$/, (m) => `a ZIP with a program inside (${m[1]})`],
    [/^Office-fil i gammalt format \(kan ha makron\)$/, () => "an Office file in the old format (may have macros)"],
    [/^Office\/ODF-dokument \(([\w-]+)\)$/, (m) => `Office/ODF document (${m[1]})`],
    [/^(.+), (\d+(?:\.\d+)? (?:B|kB|MB))$/, (m) => `${trServer(m[1])}, ${m[2]}`],
    // The owner's phone as a remote (docs/REMOTE.md): why a code cannot be made, and what is refused.
    [/^det går inte från en fjärrkontroll, bara på datorn$/, () => "that cannot be done from a remote, only on the computer"],
    [/^bara på datorns egen skärm$/, () => "only on the computer's own screen"],
    [/^bara på datorns egen skärm eller från en fjärrkontroll$/, () => "only on the computer's own screen or from a remote"],
    // docs/CLOUD.md §10.3: get device is a phone's question about itself.
    [/^bara från en telefon, om sig själv$/, () => "only from a phone, about itself"],
    [/^inte en fjärrkontroll$/, () => "not a remote"],
    [/^inställningen relay_web är ingen adress som telefonen kan använda \(skriv reläets namn, utan något framför, eller en hel wss:\/\/-adress\)$/, () => "the setting relay_web is not an address the phone can use (write the relay's name, with nothing in front of it, or a whole wss:// address)"],
    [/^inställningen relay_web börjar med ws:\/\/: en telefon når bara ett relä över wss:\/\/$/, () => "the setting relay_web begins with ws://: a phone only reaches a relay over wss://"],
    [/^telefonen kunde inte sparas: det går inte att skriva i DAP-Shares mapp just nu \(är disken full\?\)\. Frågan står kvar\.$/, () => "the phone could not be stored: DAP-Share's folder cannot be written to right now (is the disk full?). The question is still there."],
    [/^listan över telefoner går inte att läsa just nu; försök igen$/, () => "the list of phones cannot be read right now; try again"],
    [/^telefonen är bortkopplad nu, men listan gick inte att spara \(är disken full\?\)\. Gör plats på disken: annars är telefonen tillbaka när DAP-Share startas om\.$/, () => "the phone is disconnected now, but the list could not be saved (is the disk full?). Make room on the disk: otherwise the phone is back when DAP-Share is started again."],
    [/^sammanhanget ska vara en kort text$/, () => "the context must be a short text"],
    [/^koden ska vara text$/, () => "the code must be text"],
    [/^identiteterna ska vara en lista med adresser \(dap:crypto:…\)$/, () => "the identities must be a list of addresses (dap:crypto:…)"],
    [/^filerna ska vara en lista med namn$/, () => "the files must be a list of names"],
    [/^telefonen når datorn genom ett relä, och den här agenten har inget$/, () => "the phone reaches the computer through a relay, and this agent has none"],
    [/^reläet är angivet som en sifferadress; telefonen behöver dess namn \(inställningen relay_web\)$/, () => "the relay is given as a number; the phone needs its name (the setting relay_web)"],
    [/^agenten har ingen skärm igång$/, () => "the agent has no screen running"],
    [/^frågan är för stor$/, () => "the question is too large"],
    [/^frågan blev aldrig klar$/, () => "the question was never finished"],
    [/^svaret är för stort för en fjärrkontroll$/, () => "the answer is too large for a remote"],
    [/^agenten har ingen delningsmapp$/, () => "the agent has no share folder"],
    [/^det där är inget filnamn$/, () => "that is not a file name"],
    [/^filen är tom$/, () => "the file is empty"],
    [/^filen är större än (.+)$/, (m) => `the file is larger than ${m[1]}`],
    [/^kan inte skriva i delningsmappen: (.*)$/, (m) => `cannot write in the share folder: ${m[1]}`],
    [/^en fil från telefonen läggs i delningsmappen eller i biblioteket, ingen annanstans$/, () => "a file from the phone goes into the share folder or the library, nowhere else"],
    [/^agenten har inget bibliotek$/, () => "the agent has no library"],
    [/^kan inte skriva i biblioteket: (.*)$/, (m) => `cannot write in the library: ${m[1]}`],
    [/^filen ligger kvar: den gick inte att flytta till papperskorgen \((.*)\)$/, (m) => `the file is still there: it could not be moved to the trash (${m[1]})`],
    [/^det där trycket är redan använt till en annan fråga$/, () => "that press has already been used for another question"],
    // The two settings of the computer itself (docs/REMOTE.md §6).
    [/^den här datorn kan inte hållas vaken av DAP-Share$/, () => "this computer cannot be kept awake by DAP-Share"],
    [/^kunde inte hålla datorn vaken$/, () => "could not keep the computer awake"],
    [/^DAP-Share kan inte startas vid inloggning härifrån$/, () => "DAP-Share cannot be started at login from here"],
    [/^kan inte skriva inloggningsfilen: (.*)$/, (m) => `cannot write the login file: ${m[1]}`],
    [/^bara på datorn$/, () => "only on the computer"],
    [/^nivå 3 finns inte i Node-agenten$/, () => "level 3 does not exist in the Node agent"],
    [/^inte en vän$/, () => "not a friend"],
    [/^nivån är 1, 2 eller 3$/, () => "the level is 1, 2 or 3"],
    // The cloud's switch (docs/CLOUD.md §9.6, §9.2).
    [/^Den här reläservern har inget moln\.$/, () => "This relay has no cloud."],
    [/^Den här DAP-Share känner inte molntjänsten\.$/, () => "This DAP-Share does not know the cloud service."],
    // docs/CLOUD.md §11.8: the successor, and a friend's new address.
    [/^bara en telefon som fungerar även när datorn är av kan ta över$/, () => "only a phone that works when the computer is off too can take over"],
    [/^ingen sådan telefon$/, () => "no such phone"],
    [/^ingen sådan fråga$/, () => "no such question"],
    // docs/AGENTS.md §3, §4: what the projects module says when a press cannot be made.
    [/^välj en vän$/, () => "choose a friend"],
    [/^du har redan 5 projekt igång$/, () => "you already have 5 projects going"],
    [/^ni har redan 3 projekt igång$/, () => "you already have 3 projects going together"],
    [/^projektet behöver ett namn$/, () => "the project needs a name"],
    [/^beskrivningen får vara högst 1000 tecken$/, () => "the description may be at most 1000 characters"],
    [/^slutdatumet måste vara inom 30 dagar$/, () => "the deadline must be within 30 days"],
    [/^rapporttiden går inte att använda$/, () => "the report time cannot be used"],
    [/^öppna omgången först$/, () => "open the round first"],
    [/^uppdraget går inte att läsa$/, () => "the task cannot be read"],
    [/^idéerna får vara högst 2000 tecken$/, () => "the ideas may be at most 2000 characters"],
    [/^uppdraget får vara högst 64 KiB$/, () => "the task may be at most 64 KiB"],
    [/^filen måste komma från biblioteket eller delade mappen$/, () => "the file must come from the library or the shared folder"],
    [/^filen finns inte$/, () => "the file is not there"],
    [/^filen är för stor$/, () => "the file is too large"],
    [/^för många filer i omgången$/, () => "too many files in the round"],
    [/^omgången är för stor$/, () => "the round is too large"],
    [/^projektet tar inte emot en ny omgång nu$/, () => "the project takes no new round now"],
    [/^det finns ingen egen omgång att ändra$/, () => "there is no round of yours to change"],
    [/^vänta på svar, eller ändra din omgång$/, () => "wait for an answer, or change your round"],
    [/^40 omgångar utan start: starta eller säg nej tack$/, () => "40 rounds without a start: start or say no thanks"],
    [/^det går bara före start; stoppa i stället$/, () => "that is only before the start; stop instead"],
    [/^det finns ingen omgång från vännen att starta$/, () => "there is no round from the friend to start"],
    [/^det finns ingen omgång från vännen att öppna$/, () => "there is no round from the friend to open"],
    [/^(.+) ändrade under tiden\. Se det nya\.$/, (m) => `${m[1]} changed it in the meantime. See the new one.`],
    [/^bara ett projekt som pågår kan pausas$/, () => "only a running project can be paused"],
    [/^bara den som pausade kan fortsätta$/, () => "only the one who paused can continue"],
    [/^projektet är redan slut$/, () => "the project has already ended"],
    [/^deadline kan bara ändras efter start$/, () => "the deadline can only be changed after the start"],
    [/^ny deadline: högst 30 dagar fram$/, () => "new deadline: at most 30 days ahead"],
    [/^inget att svara på$/, () => "nothing to answer"],
    [/^uppdraget ändras bara medan projektet pågår$/, () => "the task is changed only while the project runs"],
    [/^projektet tar inte emot filer nu$/, () => "the project takes no files now"],
    [/^det finns inga två versioner här$/, () => "there are no two versions here"],
    [/^välj en av de två versionerna$/, () => "choose one of the two versions"],
    [/^versionen finns inte kvar på disken$/, () => "the version is no longer on the disk"],
    [/^projektet finns inte$/, () => "the project does not exist"],
    [/^projektet finns redan med den adressen$/, () => "the project already exists with that address"],
    [/^tiden går inte att läsa$/, () => "the time cannot be read"],
    [/^AI:ns\ namn\ går\ inte\ att\ läsa$/, () => "the AI's name cannot be read"],
    [/^Dina\ projekt\ är\ fulla:\ högst\ 400\ MiB\ tillsammans\.$/, () => "Your projects are full: at most 400 MiB together."],
    [/^Projektet\ är\ fullt:\ högst\ 200\ MiB\ från\ dig\.$/, () => "The project is full: at most 200 MiB from you."],
    [/^Projektet\ är\ fullt:\ högst\ 50\ filer\ från\ dig\.$/, () => "The project is full: at most 50 files from you."],
    [/^Projektet\ är\ fullt\.\ Pausat\.$/, () => "The project is full. Paused."],
    [/^bara\ under\ files\/\ eller\ results\/$/, () => "only under files/ or results/"],
    [/^base\ är\ inte\ den\ senaste\ versionen$/, () => "base is not the newest version"],
    [/^beskrivningen\ är\ för\ lång\ eller\ går\ inte\ att\ läsa$/, () => "the description is too long or cannot be read"],
    [/^dagens\ anteckningar\ är\ fulla\ \(1\ MiB\)$/, () => "today's notes are full (1 MiB)"],
    [/^de\ röda\ filerna\ går\ inte\ att\ läsa$/, () => "the red files cannot be read"],
    [/^en\ fil\ går\ inte\ att\ läsa$/, () => "a file cannot be read"],
    [/^en\ fil\ i\ omgången\ går\ inte\ att\ läsa$/, () => "a file in the round cannot be read"],
    [/^en\ fil\ med\ samma\ namn\ finns\ redan\ i\ omgången$/, () => "a file with the same name is already in the round"],
    [/^en\ länk\ eller\ fil\ står\ i\ vägen\ i\ projektmappen$/, () => "a link or a file is in the way in the project folder"],
    [/^en\ länk\ eller\ mapp\ står\ i\ vägen\ i\ projektmappen$/, () => "a link or a folder is in the way in the project folder"],
    [/^en\ okänd\ version\ av\ projektet$/, () => "an unknown version of the project"],
    [/^filen\ finns\ inte\ än:\ ingen\ base$/, () => "the file is not there yet: no base"],
    [/^filen\ hör\ inte\ till\ omgången\ ni\ startade$/, () => "the file is not part of the round you started"],
    [/^filen\ ändrades\ medan\ den\ kopierades$/, () => "the file changed while it was being copied"],
    [/^filen\ är\ inte\ den\ som\ erbjöds$/, () => "the file is not the one offered"],
    [/^finns\ inte$/, () => "is not there"],
    [/^första\ omgången\ har\ ingen\ före\ sig$/, () => "the first round has none before it"],
    [/^högst\ 16\ 000\ tecken$/, () => "at most 16,000 characters"],
    [/^kunde\ inte\ göra\ ett\ id$/, () => "could not make an id"],
    [/^läget\ går\ inte\ att\ läsa$/, () => "the state cannot be read"],
    [/^mappen\ hamnade\ utanför\ Projekt$/, () => "the folder ended up outside Projekt"],
    [/^mappen\ kunde\ inte\ göras$/, () => "the folder could not be made"],
    [/^mappens\ namn\ går\ inte\ att\ använda$/, () => "the folder's name cannot be used"],
    [/^namnet\ går\ inte\ att\ använda$/, () => "the name cannot be used"],
    [/^okänd\ tryckning$/, () => "unknown press"],
    [/^omgången\ före\ går\ inte\ att\ läsa$/, () => "the round before cannot be read"],
    [/^omgången\ går\ inte\ att\ läsa$/, () => "the round cannot be read"],
    [/^projektet\ går\ inte\ att\ läsa$/, () => "the project cannot be read"],
    [/^projektet\ pågår\ inte$/, () => "the project is not running"],
    [/^projektet\ är\ inte\ mellan\ er\ två$/, () => "the project is not between the two of you"],
    [/^projektets\ id\ går\ inte\ att\ läsa$/, () => "the project's id cannot be read"],
    [/^slutdatumet\ är\ för\ långt\ bort$/, () => "the deadline is too far away"],
    [/^tidszonen\ går\ inte\ att\ läsa$/, () => "the time zone cannot be read"],
    [/^två\ filer\ med\ samma\ namn\ i\ omgången$/, () => "two files with the same name in the round"],
    [/^uppdraget\ \(BRIEF\)\ går\ inte\ att\ läsa$/, () => "the task (BRIEF) cannot be read"],
    [/^utanför\ projektmappen$/, () => "outside the project folder"],
    [/^vem\ projektet\ är\ mellan\ går\ inte\ att\ läsa$/, () => "who the project is between cannot be read"],
    [/^vilka\ filer\?$/, () => "which files?"],
    [/^För många skrivningar, försök om (\d+) minuter\.$/, (m) => `Too many writes, try again in ${m[1]} minutes.`],
    [/^(.+) sa nej tack$/, (m) => `${m[1]} said no thanks`],
    [/^(.+) syns inte i projektet just nu\. Pausat\.$/, (m) => `${m[1]} is not visible in the project right now. Paused.`],
    [/^Något från (.+) kom på fel plats\. Projektet är pausat\.$/, (m) => `Something from ${m[1]} came at the wrong place. The project is paused.`],
    // The project tools and the AI connections (docs/AGENTS.md §1.3, §3.7, §5.4, §7.2; dap_project_tools.REFUSALS).
    [/^Försök igen\.$/, () => "Try again."],
    [/^Den här kopplingen finns inte längre\. Be ägaren koppla en AI på datorn\.$/, () => "This connection no longer exists. Ask the owner to connect an AI on the computer."],
    [/^DAP-Share når inte AI-dörren just nu\. Försök igen om en stund\.$/, () => "DAP-Share cannot reach the AI door just now. Try again in a while."],
    [/^Reläet har ingen AI-dörr\. Använd raden för Claude-appen, Codex eller Claude Code\.$/, () => "The relay has no AI door. Use the line for the Claude app, Codex or Claude Code."],
    [/^AI-dörren gav ingen kod\. Försök igen\.$/, () => "The AI door gave no code. Try again."],
    [/^Frågan finns inte längre\.$/, () => "The question is no longer there."],
    [/^den här AI:n är redan kopplad$/, () => "this AI is already connected"],
    [/^Den här AI:n är kopplad för ett annat projekt\.$/, () => "This AI is connected for another project."],
    [/^Datorn är av\. Projektet väntar tills den är på igen\.$/, () => "The computer is off. The project waits until it is on again."],
    [/^Den här AI:n är inte bekräftad än\. Kör dap_whoami och be ägaren svara på datorn\.$/, () => "This AI is not confirmed yet. Run dap_whoami and ask the owner to answer on the computer."],
    [/^Den här AI:n har inget projekt än\. Välj den när du startar ett\.$/, () => "This AI has no project yet. Choose it when you start one."],
    [/^Det projektet finns inte för den här AI:n\.$/, () => "That project does not exist for this AI."],
    [/^Projektet har inte startat än\.$/, () => "The project has not started yet."],
    [/^Väntar på att vännen ser starten\.$/, () => "Waiting for the friend to see the start."],
    [/^Pausat av dig\.$/, () => "Paused by you."],
    [/^Pausat av vännen\.$/, () => "Paused by the friend."],
    [/^Agenterna är klara\.$/, () => "The agents are done."],
    [/^Projektet är slut sedan (.+)\. Bara ägaren kan ändra deadline\.$/, (m) => `The project ended ${m[1]}. Only the owner can change the deadline.`],
    [/^Projektet är slut: be ägaren ta bort den här uppgiften\.$/, () => "The project has ended: ask the owner to delete this task."],
    [/^Bara filer i projektet: files\/ eller results\/, en mapp till som mest\.$/, () => "Only files in the project: files/ or results/, one more folder at most."],
    [/^Den filen finns inte i projektet\.$/, () => "That file is not in the project."],
    [/^För många anrop, försök om (\d+) minuter\.$/, (m) => `Too many calls, try again in ${m[1]} minutes.`],
    [/^För många anrop, försök om en minut\.$/, () => "Too many calls, try again in a minute."],
    [/^För många skrivningar, försök om en minut\.$/, () => "Too many writes, try again in a minute."],
    [/^Filen är för stor för ett anrop: högst (\d+) KiB\.$/, (m) => `The file is too large for one call: at most ${m[1]} KiB.`],
    [/^Svaret blev för stort\. Be om en mindre del\.$/, () => "The answer became too large. Ask for a smaller part."],
    [/^Dagens anteckningar är fulla \(1 MiB\)\.$/, () => "Today's notes are full (1 MiB)."],
    [/^Rapporterna är fulla \(4 MiB\)\.$/, () => "The reports are full (4 MiB)."],
    [/^Projektet är fullt: högst (\d+) filer från dig\. Skriv en ny version av en befintlig fil i stället\.$/, (m) => `The project is full: at most ${m[1]} files from you. Write a new version of an existing file instead.`],
    [/^Vännen ändrade under tiden\. Se det nya\.$/, () => "The friend changed it in the meantime. See the new one."],
    [/^Fel i anropet: (.+)\.$/, (m) => `Wrong call: ${m[1]}.`],
    [/^Din AI har inte frågat än\. Be den köra dap_whoami\.$/, () => "Your AI has not asked yet. Ask it to run dap_whoami."],
    [/^högst (\d+) kopplade AI:er$/, (m) => `at most ${m[1]} connected AIs`],
    [/^det namnet har redan en annan AI$/, () => "another AI already has that name"],
    [/^ge AI:n ett namn$/, () => "give the AI a name"],
    [/^finns inte$/, () => "does not exist"],
    [/^projektet är slut$/, () => "the project has ended"],
    [/^bara en bekräftad AI kan väljas$/, () => "only a confirmed AI can be chosen"],
    [/^projektet pågår inte$/, () => "the project is not running"],
    [/^en anteckning kan inte börja med Ägaren: eller ha en rad som är en tidsrubrik$/, () => "a note cannot begin with Ägaren: or hold a line that is a time heading"],
    [/^en rubrik på en rad, högst 120 tecken$/, () => "a title of one line, at most 120 characters"],
    [/^filen finns inte i projektet$/, () => "the file is not in the project"],
    [/^filen gick inte att läsa$/, () => "the file could not be read"],
    [/^filens namn går inte att använda$/, () => "the file's name cannot be used"],
    [/^högst 1 000 tecken$/, () => "at most 1,000 characters"],
    [/^högst 8 MiB härifrån: lägg större filer i projektets mapp$/, () => "at most 8 MiB from here: put larger files in the project's folder"],
    [/^skriv något, högst 4 000 tecken$/, () => "write something, at most 4,000 characters"],
    [/^vilken fil\?$/, () => "which file?"],
    [/^uppdraget får vara högst 64 KiB$/, () => "the task may be at most 64 KiB"],
    [/^inget förslag väntar$/, () => "no proposal is waiting"],
    [/^den filen kan inte visas$/, () => "that file cannot be shown"],
    [/^Du har lagt båda DAP-Share-raderna i samma AI\. Ta bort en av dem\.$/, () => "You put both DAP-Share lines into the same AI. Remove one of them."],
    [/^Du har två DAP-Share-projekt i samma AI-app\. En app kan bara ha ett projekt åt gången\.$/, () => "You have two DAP-Share projects in the same AI app. One app can only have one project at a time."],
    [/^Pausat av (.+)$/, (m) => `Paused by ${m[1]}`],
    [/^Stoppat av (.+)\. Filerna finns kvar hos er båda\.$/, (m) => `Stopped by ${m[1]}. The files stay with you both.`],
  ];
  function trServer(text) {
    if (LANG !== "en" || typeof text !== "string") return text;
    for (let i = 0; i < SERVER_EN.length; i++) { const m = SERVER_EN[i][0].exec(text); if (m) return SERVER_EN[i][1](m); }
    return text;
  }
  // The markup is written in Swedish; in English every text, placeholder, title and spoken name that has a translation is swapped once.
  (function translateStatic() {
    const link = document.getElementById("langLink");
    link.textContent = LANG === "en" ? "Svenska" : "English";
    link.href = "?lang=" + (LANG === "en" ? "sv" : "en");
    document.documentElement.lang = LANG;
    if (LANG !== "en") return;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null, false);
    const nodes = []; let n;
    while ((n = walker.nextNode())) nodes.push(n);
    nodes.forEach((node) => {
      if (node.parentNode && node.parentNode.nodeName === "SCRIPT") return;
      const key = node.nodeValue.trim();
      if (key && EN[key] !== undefined) node.nodeValue = node.nodeValue.replace(key, EN[key]);
    });
    ["placeholder", "title", "aria-label"].forEach((a) => {
      [].forEach.call(document.querySelectorAll("[" + a + "]"), (el) => { const k = el.getAttribute(a); if (EN[k] !== undefined) el.setAttribute(a, EN[k]); });
    });
  })();

  let shelfOpen = null;    // the friend whose folder the owner is looking in
  let found = null;        // the last answer from the directory, or null before any search
  let personOpen = null;   // the friend whose page is in front
  let personMoreOpen = false; // Mer, on that page: Gör till främling, Ta bort, Blockera
  let expanded = {};       // the rows in Waiting the owner opened: a delivery id, or "req:" + dap_id
  let discarding = {};     // Discard with five seconds of undo: delivery id -> the timer that posts it
  let pairAskHtml = "";    // the pairing question, drawn under the phones and on Hem alike
  let offlineSince = null; // when the screen first saw the relay gone, for "Offline · 2 h"
  let journalFilter = "all";
  let meOpen = false;      // the sheet under the owner's name
  // ---- one door to the agent: everything the screen asks goes through api(), and nothing else here
  // talks to the agent. On the agent's own screen that is fetch to /api/share/<name>. A page that
  // reaches the agent some other way (the owner's phone as a remote, docs/REMOTE.md §5) sets
  // window.DAP_TRANSPORT before this script starts: (method, name, body) → a promise of the answer
  // as the agent's API gives it, a refusal ({error}) included; it rejects when the agent cannot be
  // reached. `method` is "GET" or "POST" and `name` what comes after /api/share/. `body` is always
  // an object: what a POST sends, or what a GET takes as its query (place for files).
  const TRANSPORT = typeof window.DAP_TRANSPORT === "function" ? window.DAP_TRANSPORT : null;
  function api(method, name, body) {
    const what = body || {};
    if (TRANSPORT) return new Promise((resolve) => resolve(TRANSPORT(method, name, what)));
    if (method === "POST") return fetch("api/share/" + name, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(what) }).then((r) => r.json());
    const query = Object.keys(what).map((k) => encodeURIComponent(k) + "=" + encodeURIComponent(what[k])).join("&");
    return fetch("api/share/" + name + (query ? "?" + query : "")).then((r) => r.json());
  }
  // The three folders at the top (docs/SCREEN.md §1). On the computer the agent shows a folder in
  // Finder. A page that carries the screen somewhere else (the owner's phone) and has its own way to
  // show what is in a folder sets window.DAP_FOLDER before this script starts: (place), with place
  // "share", "received" or "library". Without it a remote has no such button.
  const FOLDER = typeof window.DAP_FOLDER === "function" ? window.DAP_FOLDER : null;
  // A press is taken once: the button that was pressed stays off until the agent has answered.
  // On the computer that is a blink; through a phone's line it can be seconds, and a second
  // press of Share would be a second share.
  let pressed = null;
  document.addEventListener("click", (e) => {
    const b = e.target && e.target.closest ? e.target.closest("button") : null;
    if (!b) return;
    pressed = b;
    setTimeout(() => { if (pressed === b) pressed = null; }, 0);
  }, true);
  const post = (p, body) => {
    const b = pressed;
    pressed = null;
    const asked = api("POST", p, body);
    // A press from the owner's phone whose withdrawal from the cloud waits for the computer to reach it
    // (docs/CLOUD.md §5.6): said after whatever the press itself says.
    asked.then((r) => { if (r && r.cloud_later === true) setTimeout(() => toast(tr("Görs i molnet när datorn når det")), 0); }, () => {});
    if (!b || b.disabled) return asked;
    b.disabled = true;
    b.setAttribute("aria-busy", "true");
    const back = () => { b.disabled = false; b.removeAttribute("aria-busy"); };
    asked.then(back, back);
    return asked;
  };
  // What names one share when it is stopped: the agent builds the same from what it holds, so a
  // list that changed on another screen never makes Stop hit another share.
  const policyKey = (p) => [p.audience, p.valid_until].concat((p.items || []).map((it) => it.id)).join("|");
  const loader = (text) => `<span class="loader"><picture><source srcset="icon.svg" media="(prefers-reduced-motion: reduce)"><img src="icon-animated.svg" alt="" width="28" height="28"></picture><span>${esc(text)}</span></span>`;
  const busy = (text) => { const b = $("busy"); if (text) { b.innerHTML = loader(text); b.style.display = "block"; } else { b.style.display = "none"; b.innerHTML = ""; } };
  const toast = (msg) => { const t = $("toast"); t.textContent = msg; t.style.display = "block"; clearTimeout(toast.t); toast.t = setTimeout(() => (t.style.display = "none"), 4000); };
  const kb = (n) => (n < 1024 ? n + " B" : n < 1048576 ? Math.round(n / 1024) + " kB" : (n / 1048576).toFixed(1) + " MB");
  const when = (iso) => new Date(typeof iso === "number" ? iso * 1000 : iso).toLocaleTimeString(LOCALE);
  let state = null;
  let stateAsked = 0;    // when the state that is here was asked for
  let relayFilled = false;
  let remoteCode = null; // the pairing code this page was given: { expires_at, made }. The agent never repeats a code.
  let removeAsk = null;  // the phone the owner pressed Remove on, until the second press
  let shutAsk = null;    // on a phone as a device: the device the owner pressed Stäng ute on, until the answer in its row
  let refusedSeen = {};  // the refused decisions the owner said OK to (docs/CLOUD.md §10.12): this browser's, never sent
  try { refusedSeen = JSON.parse(localStorage.getItem("beta-dap_refused_seen") || "{}") || {}; } catch (e) { refusedSeen = {}; }
  let folderSeen = false;
  // What is drawn again every other second is only written when it has changed: a button is not replaced under a press.
  // Shown beside the word for a project that runs (state "started"), nowhere else.
  // Only while both sides' AIs are at work (SCREEN.md §2.9; the owner's word, 2026-12-16).
  const together = (p) => !!(p && p.state === "started" && p.working && p.working.me && p.working.friend);
  const waitAi = (p) => (!p || p.state !== "started" || !p.working || together(p) ? "" : !p.working.me && !p.working.friend ? tr("Väntar på båda AI:erna.") : p.working.friend ? tr("Väntar på din AI.") : p.ai && p.ai.friend_has_ai === false ? tr("{name} har inte kopplat någon AI än.", { name: p.friend_name }) : tr("Väntar på {name}s AI.", { name: p.friend_name }));
  // One line of who wrote last and when the next report is due (SCREEN.md §2.12).
  const projProgress = (p) => {
    if (!p || p.state !== "started" || !p.working) return "";
    const one = (at, wrote, never) => (at ? tr(wrote, { name: p.friend_name, time: aiWhen(at) }) : tr(never, { name: p.friend_name }));
    const parts = [one(p.working.me_at, "Din AI skrev senast {time}", "Din AI har inte skrivit än"), one(p.working.friend_at, "{name}s AI skrev senast {time}", "{name}s AI har inte skrivit än")];
    if (p.ai && p.ai.next_report_at) parts.push(tr("nästa rapport {time}", { time: aiWhen(p.ai.next_report_at) }));
    return parts.join(" · ");
  };
  const working = (p) => (together(p) ? '<span class="working" aria-hidden="true"><i></i><i></i><b></b><b></b></span>' : "");
  const setHtml = (el, html) => { if (el.dapHtml !== html) { el.innerHTML = html; el.dapHtml = html; } };
  const day = (seconds) => new Date(seconds * 1000).toLocaleDateString(LOCALE, { year: "numeric", month: "short", day: "numeric" });
  const dayTime = (seconds) => new Date(seconds * 1000).toLocaleString(LOCALE, { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
  const COLOUR_ORDER = { red: 0, yellow: 1, green: 2 };
  const AUD = () => ({ MET_IN_PERSON: tr("den jag träffar fysiskt"), FRIENDS: tr("vänner"), LISTED: tr("namngivna"), ANYONE_WITH_CODE: tr("den som har koden") });
  // The owner's own AI agent: what it may do, never called "nivå" on the screen, so that it is never
  // mixed up with a friend's level (docs/AGENTS.md §2.1, choice A). `advisor.level` stays in code.
  const LEVEL = () => ({ 0: tr("Tittar: ser mappen och läget, inget mer"), 1: tr("Föreslår: lägger förslag här, du säger ja eller nej"), 2: tr("Delar inom gränser: delar själv, men bara inom dina regler"), 3: tr("Delar fritt: delar själv med vänner, utan gränser") });
  // The agent's level in one word, for the row under Settings and the status line's sheet.
  const levelWord = (adv) => (adv.off ? tr("av") : tr(or({ 0: "tittar", 1: "föreslår", 2: "delar inom gränser", 3: "delar fritt" }[adv.level], String(adv.level))));

  // ---- A friend's level (docs/AGENTS.md §2, §7.3). An agent from before levels says only the standing
  // yes (`receive_without_button`, no `level`): its friends keep the switch, and the screen asks
  // friends/direction as it did. ----
  const hasLevel = (c) => !!c && typeof c.level === "number";
  // The level that acts now: a paused friend is level 1 until the owner turns it on again.
  const levelNow = (c) => (c.paused ? 1 : hasLevel(c) ? c.level : c.receive_without_button ? 2 : 1);
  // The highest level the agent acts on: the Node agent has no projects and says 2.
  const levelMax = () => (state.me.level_max === 2 ? 2 : 3);
  // The highest level this screen may set: to 3 only on the computer's own screen or the owner's page
  // of an owner with only a phone; to 2 also on a screen on the local network; a phone as a remote
  // and a device only lower. A level this screen may not set is never offered (no button leads to a 403).
  const levelTop = (c, far) => Math.min(levelMax(), state.me.owner_page || (!far && !state.me.lan) ? 3 : state.me.lan && !far ? Math.max(levelNow(c), 2) : levelNow(c));
  const LEVEL_NAME = { 1: "Nivå 1 · Allt väntar på ditt ja", 2: "Nivå 2 · Gröna går rakt in", 3: "Nivå 3 · Allt går rakt in" };
  const LEVEL_WHY = { 1: "Allt från {name} väntar på ditt ja.", 2: "Filer granskningen fann rena går rakt in, aldrig program. Gula och röda väntar på ditt tryck. Pausas om {name} skickar något rött eller gult.", 3: "Allt från {name} går rakt in utan att fråga dig, även program i era projekt. Inget startas någonsin av DAP-Share. Färgen visas ändå." };
  let levelAsk = null; // the friend whose Nivå 3 was pressed, until the second press (asked twice, in red)
  // After a raise, the files that already wait from that friend (docs/AGENTS.md §2.7): offered once,
  // { dap_id, n }. A raise never lets them in by itself; [Släpp in] is the owner's own press on each.
  let releaseAsk = null;
  const heldFrom = (dap_id) => (state.inbox || []).filter((d) => d.status === "held" && d.sender && d.sender.dap_id === dap_id && !discarding[d.id]);
  // The level control of one friend (#friendLevelRow on the person's page): the level set, its fixed
  // text, the levels this screen may choose, and the red question before level 3.
  const levelRowHtml = (c, far) => {
    const set = hasLevel(c) ? c.level : levelNow(c);
    const top = levelTop(c, far);
    const name = c.display_name;
    // A paused friend: no level is "on" (level 1 acts until the owner turns it on again), and the
    // fixed text says so instead of the set level's (honest-L1); the set level can be pressed again
    // where this screen may set it, and level 3 is asked twice again (conformance-C3).
    const paused = !!c.paused;
    const choices = [1, 2, 3].filter((n) => (!paused && n === set) || n <= top);
    return `<div id="friendLevelRow" class="levelRow${paused ? " paused" : ""}" data-friend="${esc(c.dap_id)}"><div class="levels seg"><span class="segLabel">${esc(tr("Nivå"))}</span>${choices.map((n) => n === set && !paused
      ? `<button class="on" disabled data-level-now="${n}" aria-label="${esc(tr(LEVEL_NAME[n]))}">${n}</button>`
      : `<button class="quiet tiny${n === 3 ? " danger" : ""}" data-level="${n}" data-level-for="${esc(c.dap_id)}" aria-label="${esc(tr(LEVEL_NAME[n]))}">${n}</button>`).join("")}</div>`
      + `<div class="small why">${paused ? "" : `<b class="levelName">${esc(tr(LEVEL_NAME[set]).split(" · ").slice(1).join(" · "))}.</b> `}${esc(paused ? tr("Pausad nu: allt från {name} väntar tills du slår på igen.", { name }) : tr(LEVEL_WHY[set], { name }))}</div>`
      + (releaseAsk && releaseAsk.dap_id === c.dap_id ? `<div class="levelAsk" id="releaseAsk"><span>${esc(tr("Släpp in de {n} som väntar från {name}?", { n: releaseAsk.n, name }))}</span><span><button data-release-waiting="${esc(c.dap_id)}">${esc(tr("Släpp in"))}</button> <button class="quiet" data-release-not="1">${esc(tr("Inte nu"))}</button></span></div>` : "")
      + (levelAsk === c.dap_id && top >= 3 && levelNow(c) !== 3 ? `<div class="levelAsk" id="levelAsk"><span>${esc(tr("Nivå 3 för {name}? Allt {name} skickar går rakt in, även program i era projekt. Du blir inte tillfrågad igen förrän du sänker nivån.", { name }))}</span><span><button class="danger" data-level-yes="${esc(c.dap_id)}">${esc(tr("Ja, nivå 3"))}</button> <button class="quiet" data-level-no="1">${esc(tr("Nej"))}</button></span></div>` : "")
      + "</div>";
  };
  // Any friend at level 3 (not paused): the product sentence says that what they send is not sealed (choice AA).
  const anyLevel3 = () => state.contacts.some((c) => c.lane === "friend" && hasLevel(c) && levelNow(c) === 3);

  // ---- the owner's phone as a remote (docs/REMOTE.md §2): the phones, the code to scan, and the
  // question with the four digits. `rc` is undefined everywhere but on the computer's own screen. ----
  // docs/CLOUD.md §10.2: what a phone said it is (shown, never trusted), and whether it works when the computer is off.
  const PLATFORM_NAME = { ios: "iPhone/iPad", android: "Android", mac: "Mac", windows: "Windows", linux: "Linux", other: "annat" };
  // Why a computer did not take over with a recovery code (docs/CLOUD.md §11.6), one word from the agent.
  const FROM_PHONE_WHY = {
    code: "Det där är ingen återställningskod. Titta på koden igen: 40 tecken, i åtta grupper.",
    "no-backup": "Molnet har ingen säkerhetskopia för den koden. Den kan ha tagits tillbaka: av en nyare kod, eller av en dator som tog över med den.",
    elsewhere: "Din adress svaras just nu av en telefon eller dator som är din DAP-Share, inte av molnet. Försök igen när den är av. Har en annan dator tagit över med koden gäller den inte längre.",
    backup: "Säkerhetskopian går inte att öppna med den koden.",
    fresh: "Den här datorn har redan en egen DAP-Share med vänner eller telefoner. Den kan inte ta över en annan.",
    relay: "Molnet ligger på ett annat relä än den här datorns.",
    deputy: "Molnet svarade inte som telefonens moln. Ingenting ändrades.",
    box: "Molnet har inga nycklar till ditt valv för den här koden. Öppna DAP-Share i telefonen en gång och försök igen.",
    unreachable: "Molnet svarar inte just nu. Har datorn internet? Försök igen om en stund."
  };
  const CANNOT_WHY = { home: "öppna DAP-Share Beta från hemskärmen", crypto: "den här webbläsaren kan inte hålla nycklar säkert", again: "koppla telefonen igen" };
  function phoneDeviceHtml(x, rc) {
    let out = "";
    if (x.ask) {
      // A phone paired before the cloud was on: its row asks once, and nothing changes until the owner answers.
      out += `<div class="small"><b>${esc(tr("Ska telefonen fungera även när datorn är av? Den får då nycklarna till det som ligger i molnet."))}</b></div>` +
        `<div><button class="tiny" data-phone-device="${esc(x.dap_id)}" data-on="1">${esc(tr("Ja"))}</button> <button class="quiet tiny" data-phone-device="${esc(x.dap_id)}" data-on="0">${esc(tr("Bara när datorn är på"))}</button></div>`;
    } else if (x.device !== null && (rc.cloud || x.device)) {
      out += `<div class="small">${esc(tr(x.device ? "Fungerar även när datorn är av" : "Fungerar bara när datorn är på"))} <button class="quiet tiny" data-phone-device="${esc(x.dap_id)}" data-on="${esc(x.device ? "0" : "1")}">${esc(tr(x.device ? "Stäng av" : "Slå på"))}</button></div>`;
    }
    if (x.device && x.on_card && rc.cloud) {
      // docs/CLOUD.md §11.8: the device that may take over if the computer is gone. By choice P (a)
      // the first phone made a device is named by itself, and its row says so; the owner names
      // another, or none, here (deputy/successor, the computer's own screen only).
      if (x.successor) out += `<div class="small" data-successor-row="${esc(x.dap_id)}">${esc(tr("Får ta över om datorn försvinner"))}` + (x.successor === "first" ? " · " + esc(tr("vald av sig själv, som den första")) : "") + ` <button class="quiet tiny" data-successor-none="1">${esc(tr("Ingen ska ta över"))}</button></div>`;
      else out += `<div><button class="quiet tiny" data-successor="${esc(x.dap_id)}">${esc(tr("Får ta över om datorn försvinner"))}</button></div>`;
    }
    if (x.device && x.can === false) out += `<div class="small">${esc(tr("Den här telefonen kan inte fungera utan datorn: {why}", { why: tr(CANNOT_WHY[x.why] || CANNOT_WHY.again) }))}` + (x.why === "again" ? " · " + esc(tr("Koppla igen")) : "") + "</div>";
    if (x.left_off) out += `<div class="small">${esc(tr("{name} kunde inte läggas till: koppla den igen", { name: x.name }))}</div>`;
    return out;
  }
  function renderRemote(rc, asked) {
    $("remoteCard").hidden = !rc;
    $("rowPhone").hidden = !rc;
    if (!rc) { setHtml($("pairAsk"), ""); pairAskHtml = ""; return; }
    // A phone waits for the owner's yes: asked under the phones and on Hem. The digits are the
    // session's own; somebody in the middle cannot make the phone show the same ones. The question
    // is answered within five minutes of the scan, and the card says how many are left.
    const p = rc.pairing;
    const left = p && p.asked_at ? Math.max(0, Math.ceil((p.asked_at + 300 - Date.now() / 1000) / 60)) : null;
    pairAskHtml = p
      ? `<div class="meeting"><div><b>${esc(tr("En telefon vill bli din fjärrkontroll"))}</b><div class="pairName">${esc(tr("Den kallar sig {name}", { name: p.name }))}</div><div class="digits" id="pairDigits">${esc(p.digits)}</div><div class="small">${esc(tr("Tryck ja bara om din egen telefon just nu visar samma fyra siffror. Visar den något annat, eller ingenting: tryck nej. En fjärrkontroll får göra allt du gör här, utom att ändra inställningarna."))}</div><div class="small">${esc(left === null ? "" : tr("{m} min kvar att svara", { m: left }))}</div>` +
        (p.ask_device ? '<div class="small"><b>' + esc(tr("Ska telefonen fungera även när datorn är av? Den får då nycklarna till det som ligger i molnet.")) + "</b></div>" : "") + `</div>` +
        // docs/CLOUD.md §10.2: while the cloud is on, the yes says too whether the phone works when the computer is off.
        (p.ask_device
          ? `<div><button data-pair-yes="${esc(p.id)}" data-device="1">${esc(tr("Ja"))}</button> <button data-pair-yes="${esc(p.id)}" data-device="0">${esc(tr("Bara när datorn är på"))}</button> <button class="quiet" data-pair-no="${esc(p.id)}">${esc(tr("Nej"))}</button></div></div>`
          : `<div><button data-pair-yes="${esc(p.id)}">${esc(tr("Ja, tillåt"))}</button> <button class="quiet" data-pair-no="${esc(p.id)}">${esc(tr("Nej"))}</button></div></div>`)
      : "";
    setHtml($("pairAsk"), pairAskHtml);
    // The code stays up while the agent says that very code is out: used, run out or taken back, it goes.
    // (A state that was asked for before the code was made says nothing about it.)
    if (remoteCode && asked > remoteCode.made && !(rc.code && rc.code.expires_at === remoteCode.expires_at)) remoteCode = null;
    const showing = !!remoteCode && !p;
    const full = rc.phones.length >= rc.max;
    $("remotePair").hidden = !showing;
    if (showing) $("remoteUntil").textContent = tr("Koden gäller en gång, i fem minuter: till {t}.", { t: new Date(remoteCode.expires_at * 1000).toLocaleTimeString(LOCALE) });
    $("remotePairBtn").hidden = showing || !!p;
    $("remotePairBtn").disabled = full;
    const hint = full ? tr("Alla {max} platserna är tagna. Ta bort en telefon för att ansluta en ny.", { max: rc.max })
      : !rc.available ? tr("Just nu kan ingen kod göras: telefonen når datorn genom agentens relä, och det saknas eller har inget namn.") : "";
    $("remoteHint").hidden = !hint;
    $("remoteHint").textContent = hint;
    $("phoneVal").textContent = tr(rc.phones.length === 1 ? "{n} telefon" : "{n} telefoner", { n: rc.phones.length });
    if (removeAsk && !rc.phones.some((x) => x.dap_id === removeAsk)) removeAsk = null;
    setHtml($("remotePhones"), rc.phones.length
      ? rc.phones.map((x) => `<div class="srow"><span><b>${esc(x.name)}</b> <span class="badge${x.online ? "" : " off"}">${esc(tr(x.online ? "ansluten nu" : "inte ansluten nu"))}</span><div class="small">${esc(tr("Tillagd {a} · senast använd {b}", { a: day(x.added), b: dayTime(x.last_seen) }))}` +
          (x.platform ? " · " + esc(tr("säger att den är {p}", { p: tr(PLATFORM_NAME[x.platform] || "annat") })) : "") + (x.new_key ? " · " + esc(tr("ny nyckel {d}", { d: day(x.new_key) })) : "") +
          "</div>" + phoneDeviceHtml(x, rc) + "</span>" +
          (removeAsk === x.dap_id
            ? `<span class="confirm"><span class="small">${esc(tr("Ta bort {name}? Den kommer inte in igen förrän du ansluter den på nytt.", { name: x.name }))}</span><button class="danger tiny" data-phone-remove-yes="${esc(x.dap_id)}">${esc(tr("Ja, ta bort"))}</button> <button class="quiet tiny" data-phone-remove-no="1">${esc(tr("Avbryt"))}</button></span>`
            : `<button class="danger tiny" data-phone-remove="${esc(x.dap_id)}">${esc(tr("Ta bort"))}</button>`) + `</div>`).join("")
      : `<div class="empty">${esc(tr("Ingen telefon är ansluten än."))}</div>`);
  }

  // ---- what waits for the owner's yes (docs/SCREEN.md §2.3): the sealed deliveries, the friend
  // requests, the advisor's proposals. A delivery on its way to the bin (five seconds of undo) is not counted. ----
  function waitingNow() {
    const held = state.inbox.filter((d) => d.status === "held" && !discarding[d.id]);
    const requests = state.friend_requests || [];
    const proposals = state.advisor ? state.advisor.proposals.filter((p) => p.status === "pending") : [];
    const green = held.filter((d) => d.report.colour === "green" && !d.report.executable);
    // docs/CLOUD.md §11.8: a friend's new address waits for Godta or Nej (only on the owner key holder's own screen: the agent sends none elsewhere).
    const successions = (state.successions || []).filter((x) => x.ask);
    // docs/AGENTS.md §7.1: a round to answer, a change round, an extension asked, the Finder's new files, a new address.
    const projectsAsk = projectAsks();
    return { held, requests, proposals, green, successions, projects: projectsAsk, total: held.length + requests.length + proposals.length + successions.length + projectsAsk.length };
  }
  // The sender's lane in words: a friend, somebody met in the room (their code was scanned), or somebody with a code.
  function laneWord(d) {
    if (d.lane === "friend") return tr("vän");
    const met = (state.sessions || []).some((s) => s.peer && s.peer.dap_id === d.sender.dap_id && s.proximity);
    return tr(met ? "träffad" : "okänd med kod");
  }
  const worst = (deliveries) => deliveries.map((d) => d.report.colour).sort((a, b) => or(COLOUR_ORDER[a], 1) - or(COLOUR_ORDER[b], 1))[0];
  // A friend whose standing yes paused (docs/SCREEN.md §4.3): the line and its two answers. Only the computer may turn it on again.
  // A friend at level 3 is paused only on a hard fault, never by a colour (docs/AGENTS.md §2.5): its own line.
  // With levels, "Slå på igen" asks for the level that was set (level 3 asked twice again) and "OK" sets level 1.
  const pausedHtml = (c, far) => {
    const lv = hasLevel(c) ? c.level : 0;
    const again = lv === 3 ? levelTop(c, far) >= 3 : !(far && !(state && state.me.owner_page));
    const yes = lv === 3 ? `<button data-level="3" data-level-for="${esc(c.dap_id)}">${esc(tr("Slå på igen"))}</button> ` : lv ? `<button data-level="${lv}" data-level-for="${esc(c.dap_id)}">${esc(tr("Slå på igen"))}</button> ` : `<button data-direction="${esc(c.dap_id)}" data-on="1">${esc(tr("Slå på igen"))}</button> `;
    const ok = lv ? `<button class="quiet" data-level="1" data-level-for="${esc(c.dap_id)}">${esc(tr("OK"))}</button>` : `<button class="quiet" data-direction="${esc(c.dap_id)}" data-on="0">${esc(tr("OK"))}</button>`;
    const words = lv === 3 ? tr("Allt från {name} är pausat: något var fel.", { name: c.display_name }) : tr("Gröna filer från {name} stannade: något {colour} kom", { name: c.display_name, colour: tr(c.paused.colour === "red" ? "rött" : "gult") });
    return `<div class="paused"><span>${esc(words)}</span><span>${again ? yes : ""}${ok}</span></div>`;
  };
  // The two questions the owner answers once (docs/SCREEN.md §2.5), the same words wherever they are asked.
  const questionList = () => `<div class="meeting"><div><b>${esc(tr("Ska andra kunna hitta dig?"))}</b><div class="small">${esc(tr("Den som har appen kan se ditt namn och skicka en vänförfrågan. Bara vänner du accepterar ser dina filer. Du kan ändra dig under Vänner."))} <a href="${esc(PRIVACY)}" target="_blank" rel="noopener">${esc(tr("Vad som visas och sparas"))}</a></div></div><div><button data-listed="yes">${esc(tr("Ja, gör mig synlig"))}</button> <button class="quiet" data-listed="no">${esc(tr("Nej"))}</button></div></div>`;
  const questionLive = () => `<div class="meeting"><div><b>${esc(tr("Ska dina vänner se din delningsmapp?"))}</b><div class="small">${esc(tr("Då kan vänner du har accepterat hämta det som ligger i mappen, utan att du delar fil för fil. Ingen annan ser den. Du kan ändra dig under Vänner."))}</div></div><div><button data-live="yes">${esc(tr("Ja, visa den för mina vänner"))}</button> <button class="quiet" data-live="no">${esc(tr("Nej, jag väljer själv varje gång"))}</button></div></div>`;
  // How many files a friend's folder held the last time the owner looked at it: for "N nya" in the friend's row. Best effort.
  const seenKey = (dap_id) => "beta-dap_seen_" + dap_id;
  const seenCount = (dap_id) => { try { const v = localStorage.getItem(seenKey(dap_id)); return v === null ? null : Number(v); } catch (e) { return null; } };
  const rememberSeen = (dap_id, n) => { try { localStorage.setItem(seenKey(dap_id), String(n)); } catch (e) {} };

  // ---- Home (docs/SCREEN.md §2): the status line, the sheet, the one button, the green bar, the soft line ----
  // ---- the owner's phone as a device (docs/CLOUD.md §10.12): what is offered and what is not, and Settings' rows ----
  const DAY_BYTES = [200, 500, 1024, 2048]; // MB a day a device fetches by itself, at most 2 GiB (PAGE_DAY_BYTES_MAX)
  // A refused decision's kind in words, on the cloud page beside the device that made it (never the raw kind).
  const DECISION_KIND = { block: "Blockera", unblock: "Släpp in igen", remove: "Ta bort", ask: "Bli vänner", unask: "Ta tillbaka", "standing-off": "Stäng av direkt in", share: "Dela", "stop-share": "Sluta dela", "stop-share-for": "Sluta dela", "let-in": "Släpp in en fil", discard: "Kasta en fil" };
  const decisionKind = (k) => tr(DECISION_KIND[k] || "ett beslut");
  function refusedWhat(r) {
    const name = r.name || "";
    if (r.kind === "unblock") return tr("Släpp in {name} igen", { name });
    if (r.kind === "ask") return tr("Bli vänner med {name}", { name });
    if (r.kind === "let-in") return tr("Släpp in en fil");
    if (r.kind === "share") return tr("Dela");
    return tr("ett beslut");
  }
  function renderDevice(dev) {
    const d = dev ? state.me.device : null;
    // A device cannot meet anyone, fetch with a code, open a folder on the computer, or share with a code or with those met.
    // The owner's page of an owner with only a phone (docs/CLOUD.md §11.3) meets, through the relay only, while it is open.
    const meets = dev && !!state.me.owner_page && !!state.me.can_meet;
    const noMeet = dev && !meets;
    $("goReceive").hidden = noMeet;
    if (dev) $("openFolderBtn").hidden = true;
    $("meetDeviceNote").hidden = !noMeet;
    ["codeFold", "scanFold"].forEach((id) => { $(id).hidden = noMeet; });
    if (noMeet) { $("codeBody").hidden = true; $("scanBody").hidden = true; $("findCard").hidden = true; }
    $("waysBox").hidden = meets; // no computer on the network and no relay to name: the page knocks through its own
    renderMeetWindow(meets ? state.me.meet_window : null);
    const allowed = (v) => !dev || v === "FRIENDS" || v === "LISTED" || (meets && v === "ANYONE_WITH_CODE");
    [].forEach.call($("audienceIn").options, (o) => { o.hidden = o.disabled = !allowed(o.value); });
    if (!allowed($("audienceIn").value)) { $("audienceIn").value = "FRIENDS"; audienceFields(); }
    $("shareCtxIn").hidden = dev;
    $("deviceCard").hidden = !dev;
    if (!dev) { setHtml($("deviceRows"), ""); return; }
    if (state.me.owner_page) return renderOwner(state.me.owner_page, d);
    const mb = Math.round((d.day_bytes || 0) / 1048576);
    setHtml($("deviceRows"), `<div class="srow"><span>${esc(tr("Den här telefonen"))} · ${esc(tr("fungerar även när datorn är av"))}</span></div>`
      + (d.stored ? "" : `<div class="small">${esc(tr("Telefonen har inte lovat att spara DAP-Share; rensas webbplatsdata måste telefonen kopplas igen"))}</div>`)
      + (d.others || []).map((o) => o.shut
        ? `<div class="srow"><span>${esc(o.name || tr("Telefon"))}</span><span class="small">${esc(tr("utestängd"))}</span></div>`
        : shutAsk === o.key
          ? `<div class="srow"><span class="small">${esc(tr("Stäng ute {name}? Den kommer inte åt molnet förrän du släpper in den på datorn.", { name: o.name || tr("Telefon") }))}</span><span><button class="danger tiny" data-device-shut-yes="${esc(o.key)}">${esc(tr("Ja, stäng ute"))}</button> <button class="quiet tiny" data-device-shut-no="1">${esc(tr("Nej"))}</button></span></div>`
          : `<div class="srow"><span>${esc(o.name || tr("Telefon"))}</span><button class="danger tiny" data-device-shut-ask="${esc(o.key)}">${esc(tr("Stäng ute {name}", { name: o.name || tr("Telefon") }))}</button></div>`).join("")
      + `<div class="srow"><span>${esc(tr("Hämta mer per dag"))}<span class="small why">${esc(tr("Hämtar högst {n} om dagen av sig själv", { n: mb >= 1024 ? mb / 1024 + " GB" : mb + " MB" }))}</span></span><span>${DAY_BYTES.filter((n) => n > mb).slice(0, 1).map((n) => `<button class="quiet tiny" data-day-bytes="${n * 1048576}">${esc(n >= 1024 ? n / 1024 + " GB" : n + " MB")}</button>`).join("")}</span></div>`);
  }
  // An owner with only a phone (docs/CLOUD.md §11.2, §11.6): the address, the cloud, the tablets, a pairing. Only what the page does: nothing leads to a 403.
  let ownerRemoveAsk = null;
  let ownerAgainAsk = false;
  let ownerQr = false;
  function ownerCloudWord(op) {
    if (op.other_install) return tr("Molnet behöver dig");
    if (!op.deputy) return tr(op.invite === 429 ? "Molnet väntar på plats" : op.invite ? "Molnet väntar på en inbjudan" : "Molnet görs");
    return tr("Molnet på");
  }
  function renderOwner(op, d) {
    const p = op.pairing;
    const until = (sec) => new Date(sec * 1000).toLocaleTimeString(LOCALE, { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    const mb = Math.round((d.day_bytes || 0) / 1048576);
    let out = `<div class="srow"><span>${esc(tr("Den här telefonen äger din DAP-Share"))}</span><span class="small">${esc(ownerCloudWord(op))}</span></div>`
      + `<div class="srow" id="ownerAddress"><span>${esc(tr("Din adress"))}<span class="mono small why">${esc(op.dap_id)}</span></span><span><button class="quiet tiny" data-copy="${esc(op.dap_id)}">${esc(tr("Kopiera"))}</button> <button class="quiet tiny" id="ownerQrBtn" data-owner-qr="1">${esc(tr("Visa min adress"))}</button></span></div>`
      + (ownerQr ? `<div class="srow"><canvas id="ownerQr" width="220" height="220"></canvas></div>` : "")
      + (d.stored ? "" : `<div class="small">${esc(tr("Webbläsaren har inte lovat att spara DAP-Share. Rensas webbplatsdata är din DAP-Share borta."))}</div>`)
      + (!op.deputy && op.invite ? `<div class="small">${esc(tr("Molnet behöver en inbjudan: en vän som redan har molnet. Telefonen frågar igen av sig själv."))}</div>` : "")
      + (op.other_install ? (ownerAgainAsk
        // *Använd den här igen* takes writing from whichever install wrote last: a computer that took over with the code too (§5.1, §11.6). Asked first.
        ? `<div class="srow cloudLine" id="ownerAgainAsk"><span class="small">${esc(tr("Den andra slutar då skriva till molnet, också en dator som har tagit över med koden. Har du en dator: koppla hellre den här telefonen till den."))}</span><span><button class="danger tiny" id="ownerAgain" data-owner-again="1">${esc(tr("Ja, använd den här"))}</button> <button class="quiet tiny" data-owner-again-no="1">${esc(tr("Nej"))}</button></span></div>`
        : `<div class="srow cloudLine" id="ownerOtherInstall"><span>${esc(tr((op.recovery || {}).gone ? "En dator eller en annan telefon har tagit över din DAP-Share med återställningskoden. Har du en dator: koppla den här telefonen till den." : "Den här telefonen skriver inte till molnet just nu: en annan dator eller telefon med din DAP-Share gjorde det sist."))}</span><button class="quiet tiny" id="ownerAgainAskBtn" data-owner-again-ask="1">${esc(tr("Använd den här igen"))}</button></div>`) : "");
    // The recovery code (docs/CLOUD.md §11.7) and a computer later (§11.6): the page around the screen shows the code itself, never this screen.
    const rec = op.recovery || {};
    const joinRow = typeof window.DAP_JOIN === "function" && op.deputy
      ? `<div class="srow" id="ownerJoinRow"><span>${esc(tr("Har du fått en dator?"))}<span class="small why">${esc(tr("Skriv återställningskoden på datorn när den frågar, och koppla sedan den här telefonen till den. Då blir telefonen en enhet till datorn, med samma adress."))}</span></span><button class="quiet tiny" id="ownerJoin" data-owner-join="1">${esc(tr("Koppla till en dator"))}</button></div>`
      : "";
    // A code taken over elsewhere (§11.6): joining the computer is what comes next, so it leads.
    const joinFirst = !!(op.other_install && rec.gone);
    if (joinFirst) out += joinRow;
    if (typeof window.DAP_RECOVERY_CODE === "function") {
      out += `<div class="srow" id="ownerRecovery"><span>${esc(tr("Återställningskod"))}<span class="small why">${esc(tr(rec.waiting ? (rec.kept ? "Den nya koden är inte i molnet än. Till dess gäller den förra: släng den inte än." : op.deputy ? "Läggs i molnet så snart telefonen når det." : "Läggs i molnet när molnet är gjort.") : rec.kept ? "Finns i molnet. Den som har koden kan bli du." : rec.gone ? "Den gäller inte längre: den togs tillbaka i molnet." : "Ingen. Tappar du telefonen är din DAP-Share borta."))}</span></span><button class="quiet tiny" id="ownerCode" data-owner-code="1">${esc(tr(rec.kept || rec.waiting || rec.gone ? "Gör en ny kod" : "Gör en återställningskod"))}</button></div>`;
    }
    if (!joinFirst) out += joinRow;
    for (const x of op.devices || []) {
      const name = x.name || tr("Telefon");
      out += ownerRemoveAsk === x.key
        ? `<div class="srow"><span class="small">${esc(tr("Ta bort {name}? Den kommer inte åt molnet mer, och en ny nyckel görs.", { name }))}</span><span><button class="danger tiny" data-owner-remove-yes="${esc(x.key)}">${esc(tr("Ja, ta bort"))}</button> <button class="quiet tiny" data-owner-remove-no="1">${esc(tr("Nej"))}</button></span></div>`
        : `<div class="srow" data-owner-device="${esc(x.key)}"><span>${esc(name)}<span class="small why">${esc(x.on_card ? tr("fungerar även när den här telefonen är av") : x.can === false ? tr("Den här telefonen kan inte fungera utan datorn: {why}", { why: tr(CANNOT_WHY[x.why] || CANNOT_WHY.again) }) : tr("väntar på att surfplattan säger vad den kan"))}</span></span><button class="danger tiny" data-owner-remove-ask="${esc(x.key)}">${esc(tr("Ta bort"))}</button></div>`;
    }
    if (p && p.ask) {
      out += `<div class="meeting" id="ownerPairAsk"><div><b>${esc(tr("En surfplatta vill bli din enhet"))}</b> <span class="small">${esc(p.ask.name)}</span><div class="digits" id="ownerPairDigits">${esc(p.ask.digits)}</div><div class="small">${esc(tr("Är siffrorna samma som på surfplattan? Den får då nycklarna till det som ligger i molnet och fungerar även när den här telefonen är av."))}</div></div><div><button id="ownerPairYes" data-owner-answer="1">${esc(tr("Ja, gör den till en enhet"))}</button> <button class="quiet" id="ownerPairNo" data-owner-answer="0">${esc(tr("Nej"))}</button></div></div>`;
    } else if (p && p.code) {
      out += `<div class="srow" id="ownerPairCode"><span class="small">${esc(tr("Skanna koden med surfplattan, inne i DAP-Share. Den gäller en gång, i fem minuter: till {t}.", { t: until(p.expires_at) }))}</span><button class="quiet tiny" id="ownerPairCancel" data-owner-cancel="1">${esc(tr("Avbryt"))}</button></div><div class="srow"><canvas id="ownerPairQr" width="240" height="240"></canvas></div>`;
    } else if (op.can_pair) {
      out += `<div class="srow"><span></span><button class="quiet tiny" id="ownerPair" data-owner-pair="1">${esc(tr("Lägg till en surfplatta"))}</button></div>`;
    }
    // docs/CLOUD.md §11.12, 1.12: a take-over carries no friend request; how many were left behind is said once.
    if (op.requests_lost > 0) out += `<div class="srow cloudLine" id="ownerRequestsLost"><span>${esc(tr(op.requests_lost === 1 ? "1 vänförfrågan till den gamla adressen kan inte besvaras längre." : "{n} vänförfrågningar till den gamla adressen kan inte besvaras längre.", { n: op.requests_lost }))}</span><button class="quiet tiny" data-owner-lost-ok="1">${esc(tr("OK"))}</button></div>`;
    // docs/CLOUD.md §11.12, 1.2: friend requests left in the cloud while every device is off (on by default).
    if (op.deputy && op.strangers_here) out += `<div class="srow" id="ownerStrangers"><span>${esc(tr("Vänförfrågningar när allt är av"))}<span class="small why">${esc(tr("Den som vill bli din vän kan lämna en förfrågan i molnet när telefonen är stängd. För att försegla den visas ditt kort: nycklarna och när det senast förnyades."))}</span></span><span class="sset"><span class="badge${op.strangers ? "" : " off"}">${esc(tr(op.strangers ? "på" : "av"))}</span> <button class="quiet tiny" data-owner-strangers="${op.strangers ? "0" : "1"}">${esc(tr(op.strangers ? "Stäng av" : "Slå på"))}</button></span></div>`;
    // docs/CLOUD.md §11.12, 3.4: what waits in the phone's airlock, of how much, and whether the browser's grant decided it.
    if (op.held) out += `<div class="srow" id="ownerHeld"><span>${esc(tr("Mottaget som väntar på telefonen: {x} av {y}", { x: kb(op.held.bytes), y: kb(op.held.total) }))}${op.held.by === "max" ? "" : `<span class="small why">${esc(tr(op.held.by === "browser" ? "(webbläsarens gräns)" : "(webbläsaren säger inte sin gräns)"))}</span>`}</span></div>`;
    out += `<div class="srow"><span>${esc(tr("Hämta mer per dag"))}<span class="small why">${esc(tr("Hämtar högst {n} om dagen av sig själv", { n: mb >= 1024 ? mb / 1024 + " GB" : mb + " MB" }))}</span></span><span>${DAY_BYTES.filter((n) => n > mb).slice(0, 1).map((n) => `<button class="quiet tiny" data-day-bytes="${n * 1048576}">${esc(n >= 1024 ? n / 1024 + " GB" : n + " MB")}</button>`).join("")}</span></div>`;
    setHtml($("deviceRows"), out);
    if (ownerQr && $("ownerQr")) { try { drawQr(op.dap_id, $("ownerQr")); } catch (e) { /* the text is there */ } }
    if (p && p.code && $("ownerPairQr")) { try { drawQr(p.code, $("ownerPairQr")); } catch (e) { /* the code is not shown as text: it works once */ } }
  }
  function renderHome(far, w) {
    const adv = state.advisor;
    const parts = [];
    let journalPart = -1; // the part that leads to Inkorg och journal
    if (adv) parts.push(tr(adv.off ? "Agent av" : "Agent på"));
    // The cloud's one part (docs/CLOUD.md §9.6), only when it is on; the agent tells only the computer's own screen.
    const dep = far ? null : state.me.deputy;
    if (dep && dep.on) parts.push(cloudNeedsYou(dep) ? tr("Molnet behöver dig") : !dep.deputy ? tr(dep.invite === 429 ? "Molnet väntar på plats" : dep.invite ? "Molnet väntar på en inbjudan" : "Molnet görs") : dep.sending ? tr("Molnet {p} %", { p: cloudPercent(dep.sending) }) : tr("Molnet på"));
    const online = state.me.relay_status === "registered" || state.me.relay_status === "connected";
    if (state.me.relay && !online) {
      if (!offlineSince) offlineSince = Date.now();
      const h = Math.floor((Date.now() - offlineSince) / 3600000);
      parts.push(h >= 1 ? tr("Offline · {h} h", { h }) : tr("Offline"));
      journalPart = parts.length - 1;
    } else {
      offlineSince = null;
      parts.push(w.total ? tr("{n} väntar", { n: w.total }) : tr("Inget väntar"));
      journalPart = parts.length - 1;
    }
    if (state.me.owner_page) parts.push(ownerCloudWord(state.me.owner_page));
    else if (state.me.device) parts.push(tr(state.me.device.computer === "none" ? "via molnet" : "Datorn svarar inte · via molnet"));
    setHtml($("statusRest"), parts.length ? " · " + parts.map((p, i) => i === journalPart ? `<button class="part partBtn" id="statusJournal" data-go="journal" title="${esc(tr("Inkorg och journal"))}">${esc(p)}</button>` : `<span class="part">${esc(p)}</span>`).join(" · ") : "");
    $("meSheet").hidden = !meOpen;
    $("relayLine").textContent = state.me.relay ? tr("Krypterat hela vägen via {host}", { host: state.me.relay.relay.host }) : tr("Inget relä");
    $("levelLine").hidden = !adv;
    if (adv) $("levelWords").textContent = adv.off ? tr("Avstängd. Ingen AI-agent kommer åt DAP-Share.") : or(LEVEL()[adv.level], String(adv.level));
    $("versionLine").textContent = or(state.me.version, "");
    $("aboutVersion").textContent = or(state.me.version, "");
    const friends = state.contacts.filter((c) => c.lane === "friend");
    const op = state.me.owner_page;
    // The owner's page: friends fetch for 30 days after it was last opened; from day 20 home says by when (§11.2).
    const asOf = op ? (op.warn && op.open_before ? `<div id="ownerOpenBefore">${esc(tr("Öppna DAP-Share minst en gång före {date} så att vännerna kan hämta", { date: new Date(op.open_before).toLocaleDateString(LOCALE, { day: "numeric", month: "long" }) }))}</div>` : "") : state.me.device && state.me.device.as_of ? `<div>${esc(tr(state.me.device.computer === "none" ? "Som det var {t}." : "Som det var {t}. Det du gör här görs på datorn när den svarar igen.", { t: new Date(state.me.device.as_of).toLocaleTimeString(LOCALE, { hour: "2-digit", minute: "2-digit" }) }))}</div>` : "";
    // The card's words (CLAUDE.md, from the release with levels and projects): "Från min agent till din /
    // Du väljer vem som kommer in". While something waits, the short line says that it is sealed.
    setHtml($("underLine"), asOf + (w.total
      ? `<div>${esc(tr("Förseglat tills du säger ja."))}</div>`
      : `<div>${esc(tr("Från min agent till din. Du väljer vem som kommer in."))}</div>` + (friends.length || state.me.device ? "" : `<div>${esc(tr("Har du fått en kod? Dela → Hämta med en kod."))}</div>`)));
    // docs/CLOUD.md §11.6: a first start asks whether the owner has DAP-Share on a phone (a recovery code).
    $("fromPhone").hidden = !(state.me.from_phone === "ask" && !far) && $("fromPhone").dataset.busy !== "1";
    // The one button: a phone that asks comes first, in white; otherwise the count and its split.
    const notice = $("homeNotice");
    const aiAsk = aiAsking(far), needAi = w.total ? null : projNeedsAi(far);
    const aiConn = aiConnecting(far), aiNote = aiNotice();
    if (pairAskHtml) {
      notice.className = "notice pair";
      setHtml(notice, pairAskHtml.replace(' id="pairDigits"', ""));
      notice.hidden = false;
    } else if (aiConn) {
      // The AI door's connect question (docs/AGENTS.md §1.3 step 4): white, first, own screen only.
      notice.className = "notice pair";
      if (!(notice.querySelector("[data-ai-connect]") && notice.querySelector("[data-ai-connect]").getAttribute("data-ai-connect") === aiConn.id)) setHtml(notice, aiConnectHtml(aiConn));
      notice.hidden = false;
    } else if (aiAsk) {
      // A new AI connection's question (docs/AGENTS.md §1.3, §7.1): white, first, on the computer's own screen only.
      notice.className = "notice pair";
      setHtml(notice, aiAskHtml(aiAsk, true));
      notice.hidden = false;
    } else if (w.total) {
      const split = [];
      if (w.held.length) split.push(tr(w.held.length === 1 ? "{n} fil" : "{n} filer", { n: w.held.length }));
      if (w.requests.length) split.push(tr(w.requests.length === 1 ? "{n} vänförfrågan" : "{n} vänförfrågningar", { n: w.requests.length }));
      if (w.proposals.length) split.push(tr("{n} förslag", { n: w.proposals.length }));
      if (w.successions.length) split.push(tr(w.successions.length === 1 ? "{n} ny adress" : "{n} nya adresser", { n: w.successions.length }));
      if (w.projects.length) split.push(tr("{n} projekt", { n: w.projects.length }));
      notice.className = "notice";
      setHtml(notice, `<button class="noticeBtn" data-go="waiting"><b>${esc(tr("{n} väntar på ditt ja", { n: w.total }))}</b><span class="small">${esc(split.join(" · "))}</span></button>`);
      notice.hidden = false;
    } else if (aiNote) {
      notice.className = "notice pair";
      setHtml(notice, aiNoticeHtml(aiNote));
      notice.hidden = false;
    } else if (needAi) {
      // After a Start that named no AI, on a computer that has one (docs/AGENTS.md §4.4): white, one press.
      notice.className = "notice pair";
      setHtml(notice, `<button class="noticeBtn" id="homeChooseAi" data-proj="go" data-proj-id="${esc(needAi.id)}"><b>${esc(tr("Välj AI för {project}", { project: needAi.name }))}</b></button>`);
      notice.hidden = false;
    } else { notice.hidden = true; notice.className = "notice"; setHtml(notice, ""); }
    // Two or more green files: one press lets them in; above ten the list is shown first.
    $("greenBar").hidden = w.green.length < 2;
    $("greenBar").textContent = tr("Släpp in de gröna ({n})", { n: w.green.length });
    $("greenBar").dataset.greenAll = String(w.green.length);
    $("tabCount").hidden = !w.total;
    $("tabCount").textContent = String(w.total);
    // The soft line: what happened today, a part with a zero left out. An agent without `today` (the Node agent) shows none.
    const today = state.today;
    const soft = [];
    if (today) {
      if (today.straight_in) {
        const names = [];
        (today.lines || []).forEach((l) => { if (l.kind === "straight_in" && l.display_name && names.indexOf(l.display_name) < 0) names.push(l.display_name); });
        soft.push(`<button data-journal="straight_in">${esc(names.length === 1 ? tr("{n} från {who} gick rakt in", { n: today.straight_in, who: names[0] }) : tr("{n} gick rakt in", { n: today.straight_in }))}</button>`);
      }
      if (today.picked) soft.push(`<button data-journal="sent">${esc(tr(today.picked === 1 ? "{n} vald av din agent" : "{n} valda av din agent", { n: today.picked }))}</button>`);
      if (today.out) soft.push(`<button data-go="share">${esc(tr(today.out === 1 ? "{n} delning ute" : "{n} delningar ute", { n: today.out }))}</button>`);
    }
    // A project's report, its end, and an AI's BRIEF proposal (docs/AGENTS.md §5.3, §7.1): here, never on the button.
    const projSoft = projSoftParts();
    $("softLine").hidden = !soft.length && !projSoft.length;
    setHtml($("softLine"), (soft.length ? esc(tr("Idag: ")) + soft.join(" · ") : "") + (soft.length && projSoft.length ? " · " : "") + projSoft.join(" · "));
  }

  // ---- Waiting (docs/SCREEN.md §3): four groups, a group absent when empty; the paused standing yes; the two questions ----
  function renderWaiting(far, w, askHtml) {
    setHtml($("waitPair"), pairAskHtml ? `<h3 class="how">${esc(tr("Telefon frågar"))}</h3>` + pairAskHtml.replace(' id="pairDigits"', "") : "");
    // Sealed: every held delivery, red first, then yellow, then green, the newest last. A row on its
    // way to the bin says so and offers Undo; a row tapped opens the review's words under it.
    const rows = state.inbox.filter((d) => d.status === "held").sort((a, b) => (or(COLOUR_ORDER[a.report.colour], 1) - or(COLOUR_ORDER[b.report.colour], 1)) || (a.received_at < b.received_at ? -1 : a.received_at > b.received_at ? 1 : 0));
    setHtml($("meetings"), (rows.length ? `<h3 class="how">${esc(tr("Förseglat · rött först"))}</h3>` + rows.map((d) => {
      if (discarding[d.id]) return `<div class="wrow"><div class="wmain"><b>${esc(d.item.filename)}</b><div class="small">${esc(tr("Kastad"))}</div></div><div class="wbtns"><button class="quiet" data-undo="${esc(d.id)}">${esc(tr("Ångra"))}</button></div></div>`;
      const open = !!expanded[d.id];
      // On a phone as a device (docs/CLOUD.md §10.10): a note not checked yet offers Granska, one held for the computer only says so; neither is let in from here.
      if (d.check) return `<div class="wrow" data-item="${esc(d.id)}"><div class="wmain"><b>${esc(d.item.filename)}</b><div class="small">${esc(or(d.sender.display_name, d.sender.dap_id))} · ${esc(d.check === "wait" ? tr("Väntar på datorn") : kb(d.item.size_bytes || 0))}</div></div><div class="wbtns">${d.check === "fetch" ? `<button data-device-fetch="${esc(d.id)}">${esc(tr("Granska"))}</button>` : ""}<button class="danger" data-discard="${esc(d.id)}">${esc(tr("Kasta"))}</button></div></div>`;
      const can = d.report.colour !== "red" && !d.report.executable;
      const who = or(d.sender.display_name, d.sender.dap_id);
      const words = [].concat(or(d.report.findings, []), or(d.report.notes, [])).map((x) => esc(trServer(x))).join("<br>") || esc(trServer(d.report.what));
      return `<div class="wrow${open ? " open" : ""}" data-item="${esc(d.id)}"><div class="wmain"><span class="dot ${esc(d.report.colour)}"></span><b>${esc(d.item.filename)}</b><div class="small">${esc(who)} · ${esc(laneWord(d))} · ${esc(kb(d.item.size_bytes || 0))}</div></div><div class="wbtns">${can ? `<button data-release="${esc(d.id)}">${esc(tr("Släpp in"))}</button>` : ""}<button class="danger" data-discard="${esc(d.id)}">${esc(tr("Kasta"))}</button></div></div>`
        + (open ? `<div class="exp">${words}<span class="small">${esc(tr("Kom {t}", { t: when(d.received_at) }))}</span>${d.lane === "friend" ? "" : `<button class="quiet tiny" data-block="${esc(d.sender.dap_id)}" data-block-name="${esc(who)}">${esc(tr("Blockera"))}</button>`}</div>` : "");
    }).join("") : "")
      // docs/CLOUD.md §11.12, 3.4: one grey line for a sender whose offer, meant to come by itself, did not fit in the phone's airlock.
      + (state.room_short || []).map((x) => `<div class="small roomShort" data-room-short="${esc(x.dap_id)}" style="margin:0 0 8px">${esc(tr("{name} erbjöd mer än telefonen tar emot nu. Släpp in eller kasta något som väntar.", { name: x.display_name || x.dap_id }))}</div>`).join(""));
    // Friend requests: a row tapped offers Block too. Over ten an hour are counted, not shown.
    const reqs = state.friend_requests || [];
    setHtml($("requests"), (reqs.length ? `<h3 class="how">${esc(tr("Vänförfrågningar"))}</h3>` : "") + reqs.map((r) => {
      const open = !!expanded["req:" + r.dap_id];
      return `<div class="meeting" data-item="${esc("req:" + r.dap_id)}"><div>${esc(tr("Vänförfrågan från"))} <b>${esc(r.display_name)}</b><div class="mono">${esc(r.dap_id)}</div></div><div><button data-accept="${esc(r.dap_id)}">${esc(tr("Acceptera"))}</button> <button class="quiet" data-decline="${esc(r.dap_id)}">${esc(tr("Avböj"))}</button>${open ? ` <button class="quiet" data-block="${esc(r.dap_id)}" data-block-name="${esc(r.display_name)}">${esc(tr("Blockera"))}</button>` : ""}</div></div>`;
    }).join("") + (state.requests_held_back ? `<div class="small" style="margin:0 0 8px">${esc(tr(state.requests_held_back === 1 ? "1 vänförfrågan till hölls tillbaka den senaste timmen (högst 10 nya i timmen)." : "{n} vänförfrågningar till hölls tillbaka den senaste timmen (högst 10 nya i timmen).", { n: state.requests_held_back }))}</div>` : ""));
    // docs/AGENTS.md §7.1: Projekt, after friend requests. A round opens the project; the rest is answered here.
    setHtml($("waitProjects"), w.projects.length ? `<h3 class="how">${esc(tr("Projekt"))}</h3>` + w.projects.map((a) => projAskHtml(a, false)).join("") : "");
    // docs/CLOUD.md §11.8: a friend whose computer is gone goes on from their phone with a new address:
    // Godta or Nej, asked here only. An old address heard from again after a yes says so, with Lägg till igen.
    const succ = state.successions || [];
    setHtml($("successions"), succ.map((x) => x.ask
      ? `<div class="meeting" data-succession="${esc(x.dap_id)}"><div>${esc(tr("{name}s dator är borta. {name} fortsätter från sin telefon med en ny adress. Godta?", { name: x.display_name }))}<div class="mono">${esc(x.new)}</div></div><div><button data-succeed="${esc(x.dap_id)}">${esc(tr("Godta"))}</button> <button class="quiet" data-succeed-no="${esc(x.dap_id)}">${esc(tr("Nej"))}</button></div></div>`
      : `<div class="paused" data-heard="${esc(x.dap_id)}"><span>${esc(tr("{name}s gamla adress hörs av igen", { name: x.display_name }))}</span><span><button data-again="${esc(x.dap_id)}">${esc(tr("Lägg till igen"))}</button> <button class="quiet" data-again-no="${esc(x.dap_id)}">${esc(tr("Nej"))}</button></span></div>`).join(""));
    // What the agent proposes: the file names are on the row before Share can be pressed.
    const aud = AUD();
    setHtml($("asks"), (w.proposals.length ? `<h3 class="how">${esc(tr("Din agent föreslår"))}</h3>` : "") + w.proposals.map((p) => `<div class="meeting"><div>${esc(tr("Din AI-agent föreslår att du delar"))} <b>${p.files.map(esc).join(", ")}</b><div class="small">${esc(tr("till {who} i {h} h", { who: or(aud[p.audience], p.audience), h: p.hours }))}${p.context ? " · " + esc(p.context) : ""}${p.listed ? " · " + esc(tr("{n} identiteter", { n: p.listed.length })) : ""}${p.note ? " · ”" + esc(p.note) + "”" : ""} · ${when(p.at)}</div>${p.audience === "ANYONE_WITH_CODE" ? `<div class="row"><input data-code-for="${esc(p.id)}" placeholder="${esc(tr("kod (minst 6 tecken) – du väljer den, inte rådgivaren"))}"></div>` : ""}</div><div><button data-accept-proposal="${esc(p.id)}">${esc(tr("Dela"))}</button> <button class="quiet" data-reject-proposal="${esc(p.id)}">${esc(tr("Avböj"))}</button></div></div>`).join(""));
    const paused = state.contacts.filter((c) => c.paused);
    setHtml($("pausedBox"), paused.map((c) => pausedHtml(c, far)).join(""));
    // What the computer did not do of this phone's decisions (docs/CLOUD.md §10.9, §10.12), until the owner says OK.
    const refusedNow = state.me.device ? (state.me.device.refused || []).filter((r) => !refusedSeen[r.n]) : [];
    setHtml($("refusedBox"), refusedNow.map((r) => `<div class="paused"><span>${esc(tr("Datorn gjorde inte: {what} ({why})", { what: refusedWhat(r), why: tr(DECISION_WHY[r.word] || "inte ett beslut") }))}</span><span><button class="quiet" data-refused-ok="${esc(String(r.n))}">${esc(tr("OK"))}</button></span></div>`).join(""));
    setHtml($("waitAsk"), askHtml);
    $("waitEmpty").hidden = !!(w.total || pairAskHtml || paused.length || succ.length);
    $("receivedBtn").hidden = far;
  }

  // ---- Friends (docs/SCREEN.md §5.1): one row per friend with what flows, the ones asked, nearby, the folds ----
  function renderFriends(far, w) {
    const live = state.me.live_folder;
    const shelves = state.shelves || [];
    const friendIds = {}; state.contacts.forEach((c) => { friendIds[c.dap_id] = true; });
    setHtml($("contacts"), state.contacts.map((c) => {
      const sh = shelves.filter((x) => x.dap_id === c.dap_id)[0];
      const picked = sh ? sh.items.filter((it) => it.picked).length : 0;
      const liveN = sh ? sh.items.filter((it) => it.live).length : 0;
      const seen = seenCount(c.dap_id);
      const fresh = seen === null ? liveN : Math.max(0, liveN - seen);
      const mine = w.held.filter((d) => d.sender.dap_id === c.dap_id);
      const parts = [];
      if (c.lane !== "friend") parts.push(esc(tr("främling")));
      else if (hasLevel(c)) {
        parts.push(esc(c.paused ? tr("pausad") : tr("nivå {n}", { n: levelNow(c) })));
        const run = (state.projects || []).filter((p) => p.friend === c.dap_id && (p.state === "started" || p.state === "paused" || p.state === "sent" || p.state === "starting"))[0];
        if (run) parts.push(esc(run.name + " " + projStateWord(run)));
      } else if (live === true) parts.push(esc(tr("Ser din mapp")));
      const nums = [];
      if (picked) nums.push(esc(tr(picked === 1 ? "{n} vald åt dig" : "{n} valda åt dig", { n: picked })));
      if (fresh) nums.push(esc(tr(fresh === 1 ? "{n} ny i {name}s mapp" : "{n} nya i {name}s mapp", { n: fresh, name: c.display_name })));
      if (mine.length) nums.push(`<span class="dot ${esc(worst(mine))}"></span>` + esc(tr("{n} väntar", { n: mine.length })));
      if (c.device_pending) nums.unshift(esc(tr("Görs när datorn är på"))); // a decision of this phone's that waits for the computer (docs/CLOUD.md §10.12)
      const line = parts.concat(nums.slice(0, 2)).join(" · "); // at most two numbers
      return `<button class="frow" data-person="${esc(c.dap_id)}"><span class="fname">${esc(c.display_name)}${c.lane === "friend" && c.receive_without_button ? '<i class="check">✓</i>' : ""}</span>${line ? `<span class="small">${line}</span>` : ""}</button>`;
    }).join("") || `<div class="empty">${esc(tr("Inga kontakter."))}</div>`);
    // The owner's own unanswered requests, with Take back.
    const names = state.asked_names || {};
    const waitingFor = (state.asked || []).filter((a) => !friendIds[a]);
    setHtml($("asked"), waitingFor.map((a) => `<div class="frow asked"><span>${esc(or(names[a], a))} · ${esc(tr("Frågad · väntar på svar"))}</span><button class="quiet tiny" data-unask="${esc(a)}">${esc(tr("Ta tillbaka"))}</button></div>`).join(""));
    $("nearbyHead").textContent = tr(far ? "I närheten · samma wi-fi som datorn" : "I närheten · samma wi-fi");
    const metOnly = state.met.filter((m) => !state.contacts.some((c) => c.dap_id === m.dap_id));
    $("metFold").textContent = tr("Träffade ({n})", { n: metOnly.length });
    setHtml($("met"), metOnly.length ? esc(tr("Träffade: ")) + metOnly.map((m) => `${esc(m.display_name)} <button class="quiet" data-befriend="${esc(m.dap_id)}">${esc(tr("gör till vän"))}</button>`).join(" · ") : `<div class="empty">${esc(tr("Tomt."))}</div>`);
    const blockedNow = state.blocked || [];
    $("blockedFold").textContent = tr("Blockerade ({n})", { n: blockedNow.length });
    setHtml($("blockedList"), blockedNow.length
      ? `<div class="small" style="margin-top:4px">${esc(tr("Blockerade. De får inget från dig och deras förfrågningar visas inte. De får inte veta att de är blockerade."))}</div>` +
        blockedNow.map((b) => `<div class="srow"><span>${esc(b.display_name)} <span class="mono small">${esc(b.dap_id)}</span></span><button class="quiet tiny" data-unblock="${esc(b.dap_id)}">${esc(tr("Häv blockering"))}</button></div>`).join("")
      : `<div class="empty">${esc(tr("Tomt."))}</div>`);
  }

  // ---- One friend (docs/SCREEN.md §5.2): the switch of §4, the friend's folder, the shares to them, and the red buttons ----
  function renderPerson(far) {
    if (!personOpen) return;
    const c = state.contacts.filter((x) => x.dap_id === personOpen)[0];
    if (!c) { personOpen = null; if (view === "person") go("friends"); return; }
    const friend = c.lane === "friend";
    const on = !!c.receive_without_button;
    setHtml($("personHead"), `<h2 class="t">${esc(c.display_name)}</h2><div class="addr"><span class="mono">${esc(c.dap_id)}</span> <button class="quiet tiny" data-copy="${esc(c.dap_id)}">${esc(tr("Kopiera"))}</button></div>${c.interests ? `<div class="likes">${esc(tr("Gillar: "))}${esc(c.interests)}</div>` : ""}`
      + (friend && hasLevel(c) ? levelRowHtml(c, far) : "")
      + (friend && !hasLevel(c) ? `<div class="srow" style="margin-top:14px"><span>${esc(tr("Gröna filer från {name} går rakt in", { name: c.display_name }))}<span class="small why">${esc(tr("Bara filer granskningen fann rena, aldrig program. Gula och röda väntar alltid på ditt tryck. Pausas om {name} skickar något rött eller gult.", { name: c.display_name }))}</span></span><span class="sset"><span class="badge${on ? "" : " off"}">${esc(tr(on ? "på" : "av"))}</span> <button class="quiet tiny" data-direction="${esc(c.dap_id)}" data-on="${on ? "0" : "1"}"${far && !(state && state.me.owner_page) && !on ? " disabled" : ""}>${esc(tr(on ? "Stäng av" : "Slå på"))}</button></span></div>` : "")
      + (c.paused ? pausedHtml(c, far) : ""));
    // The friend's folder, as the shelf draws it: live and picked marks, Fetch per item, Fetch all.
    const sh = (state.shelves || []).filter((x) => x.dap_id === c.dap_id)[0];
    const ownShelf = !state.me.device || !!state.me.can_meet; // the owner's page fetches into its own airlock (docs/CLOUD.md §11.3)
    setHtml($("personShelf"), friend && state.me.live_folder !== undefined && ownShelf ? `<div class="srow" style="margin-top:14px"><span>${esc(tr(state.me.device ? "{name}s mapp · hämtas till telefonen, förseglat" : "{name}s mapp · hämtas till din Mac", { name: c.display_name }))}</span><button class="quiet tiny" data-browse="${esc(c.dap_id)}">${esc(tr(sh ? "Uppdatera" : "Visa mappen"))}</button></div>` : "");
    if (view === "person" && sh) rememberSeen(c.dap_id, sh.items.filter((it) => it.live).length);
    const shelfRow = (it) => `<tr><td>${esc(it.filename)}<div class="small">${esc(or(KIND_NAMES[it.kind], it.kind))} · ${kb(it.size_bytes)}${it.picked ? " · " + esc(tr("Utvalt åt dig")) : it.live ? " · " + esc(tr("I mappen")) : ""}</div></td><td style="text-align:right">${it.have ? esc(tr("du har den")) : `<button class="quiet" data-fetch="${esc(it.id)}">${esc(tr("Hämta"))}</button>`}</td></tr>`;
    const missing = sh ? sh.items.filter((it) => !it.have).length : 0;
    // Through a friend's deputy: the folder as it was when their computer last signed it (docs/CLOUD.md §6.3, 6).
    const asOf = sh && sh.via === "deputy" && sh.as_of ? `<div class="small">${esc(tr("Som det var {date}", { date: day(Date.parse(sh.as_of) / 1000) }))}${sh.left_out > 0 ? esc(tr(" och {n} till när {name}s dator är på", { n: sh.left_out, name: c.display_name })) : ""}</div>` : "";
    setHtml($("shelf"), sh
      ? asOf + (sh.items.length ? `<table><tbody>${sh.items.map(shelfRow).join("")}</tbody></table>` : `<div class="empty">${esc(tr("Inget just nu."))}</div>`) + (missing ? `<button class="quiet full" data-fetch-all="1">${esc(tr("Hämta alla ({n})", { n: missing }))}</button>` : "")
      : "");
    // docs/AGENTS.md §7.1: the projects with this friend, and a new one (not from a screen on the
    // local network, and not on a phone as a device: a round from there waits for step 5).
    const withThem = (state.projects || []).filter((p) => p.friend === c.dap_id);
    const mayNew = friend && state.projects !== undefined && !state.me.lan && !state.me.device && !state.me.owner_page;
    setHtml($("personProjects"), (withThem.length ? `<h3 class="how" style="margin-top:16px">${esc(tr("Projekt med {name}", { name: c.display_name }))}</h3>` + withThem.map((p) => `<button class="frow" data-proj="go" data-proj-id="${esc(p.id)}"><span class="fname">${esc(p.name)}</span><span class="small">${esc(projStateWord(p) + " · " + tr("slut {date}", { date: projDay(p.deadline) }))}${working(p)}</span></button>`).join("") : "")
      + (mayNew ? `<button class="quiet full" id="personNewProject" data-proj="new" data-friend="${esc(c.dap_id)}">${esc(tr("Nytt projekt med {name}", { name: c.display_name }))}</button>` : ""));
    // Shares that name only this friend, and the ways to end the friendship.
    const forThem = state.policies.filter((p) => p.audience === "LISTED" && p.listed && p.listed.length && p.listed.every((id) => id === c.dap_id)); // only this friend, however many times
    setHtml($("personFoot"), (forThem.length ? `<div class="srow" style="margin-top:14px"><span>${esc(tr("Delningar till {name}: {n} ute", { name: c.display_name, n: forThem.length }))}</span><button class="danger tiny" data-remove-for="${esc(c.dap_id)}">${esc(tr("Stoppa alla"))}</button></div>` : "")
      + `<button class="fold${personMoreOpen ? " open" : ""}" id="personMore" data-person-more="1" style="margin-top:18px">${esc(tr("Mer"))}</button><div class="foldBody" id="personMoreBody"${personMoreOpen ? "" : " hidden"}><div class="row" style="margin-top:6px">${friend && !state.me.device ? `<button class="quiet" data-demote="${esc(c.dap_id)}">${esc(tr("Gör till främling"))}</button>` : ""}<button class="danger" data-remove="${esc(c.dap_id)}">${esc(tr("Ta bort"))}</button><button class="danger" data-block="${esc(c.dap_id)}" data-block-name="${esc(c.display_name)}">${esc(tr("Blockera"))}</button></div></div>`);
  }

  // ---- Share (docs/SCREEN.md §6): what is out now, with Stop per share ----
  function renderShare() {
    const aud = AUD();
    const byAdvisor = new Set(((state.advisor && state.advisor.shares) || []).map((s) => s.index));
    $("shareNext").hidden = !state.policies.length;
    $("sendBox").hidden = !state.policies.length;
    // The code of the share just made, large, for reading out loud. Only this page knows it.
    $("codeBig").hidden = !(lastCode && state.policies.some((p) => p.audience === "ANYONE_WITH_CODE"));
    $("codeBig").textContent = lastCode || "";
    if (view === "send" && step === 3 && !state.policies.length) setStep(1); // the last share was stopped
    $("policies").className = state.policies.length ? "" : "empty";
    setHtml($("policies"), state.policies.length
      ? state.policies.map((p, i) => `<div class="meeting"><div><b>${p.items.map((it) => esc(it.filename)).join(", ")}</b><div class="small">${esc(tr("till {who}", { who: or(aud[p.audience], p.audience) }))}${p.context ? " · " + esc(p.context) : ""}${p.listed ? " · " + esc(tr("{n} identiteter", { n: p.listed.length })) : ""} · ${esc(tr("till {when}", { when: new Date(p.valid_until).toLocaleString(LOCALE) }))}${byAdvisor.has(i) ? " · <b>" + esc(tr("delat av rådgivaren")) + "</b>" : ""}</div></div><button class="danger" data-unshare="${i}" data-what="${esc(policyKey(p))}">${esc(tr("Stoppa"))}</button></div>`).join("")
      : esc(tr("inget")));
    $("liveNote").hidden = state.me.live_folder !== true;
  }

  // ---- Projects (docs/AGENTS.md §3, §4, §7): a folder with one friend, a template both agreed to.
  // The agent says what each project is and which presses this screen may make now (`can`); a press
  // not there is never offered (§7.3). Everything the friend wrote (names, brief, file names) is
  // shown through esc(), as text, never as Markdown or HTML (§3.8). Only the Python agent has
  // projects: an agent without `state.projects` shows none of this. ----
  let projOpen = null;      // the local id of the project in front
  let projFromFeed = false; // that page was opened from a line of home's feed
  let projForm = null;      // the form in front: { mode: "new" | "ideas" | "replace" | "change", friend, id }
  let projMoreOpen = false; // Mer, on the project page
  let projAllOpen = false;  // Visa allt, in the summary
  let projRemoveAsk = null; // the project whose Ta bort projektet was pressed once (asked twice, SCREEN.md §2.10)
  let projStopAsk = null;   // the project whose Stoppa was pressed once (asked twice, §4.5)
  let projStartAsk = null;  // on a phone, Start is asked twice too (§7.3)
  let projExtendOpen = null; // the project whose Ändra deadline shows its date
  let projExtendBase = 0;    // the deadline the new one is counted from (the old one, or now if it has passed)
  let projRed = {};         // the red files of a round the owner ticked to take in at Start: sha256 -> true
  let projPeek = null;      // one green text or image file opened in a round: { id, sha256, kind, text | type, data }
  const projects = () => (state && state.projects) || [];
  const projCan = (p, name) => !!p && (p.can || []).indexOf(name) !== -1;
  const projById = (id) => projects().filter((p) => p.id === id)[0];
  // A date the way the spec writes it: "19 dec", "19 dec 18:00"; a trailing dot of the short month is dropped.
  const projDay = (iso) => { const t = Date.parse(iso); return isNaN(t) ? "" : new Date(t).toLocaleDateString(LOCALE, { day: "numeric", month: "short" }).replace(/\.$/, ""); };
  const projTime = (iso, tz) => {
    const t = Date.parse(iso);
    if (isNaN(t)) return "";
    try { return new Date(t).toLocaleTimeString(LOCALE, tz ? { hour: "2-digit", minute: "2-digit", timeZone: tz } : { hour: "2-digit", minute: "2-digit" }); } catch (e) { return ""; }
  };
  const myTz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"; } catch (e) { return "UTC"; } };
  // "19 dec 18:00", and the other side's time when it differs (§3.3): "18:00 din tid · 12:00 hos Anna".
  function projWhen(p, iso) {
    const mine = projTime(iso, null);
    const other = p.tz && p.tz !== myTz() && !(p.round && p.round.from_me) ? projTime(iso, p.tz) : "";
    return projDay(iso) + " " + (other && other !== mine ? tr("{a} din tid · {b} hos {name}", { a: mine, b: other, name: p.friend_name }) : mine);
  }
  const REPORT_EVERY = [1, 3, 6, 8, 12, 24, "continuous"];
  const REPORT_WORD = { 1: "Varje timme", 3: "Var 3:e timme", 6: "Var 6:e timme", 8: "Var 8:e timme", 12: "Var 12:e timme", 24: "Var 24:e timme", continuous: "Kontinuerligt, tills agenterna är nöjda" };
  const reportShort = (r) => (r === "continuous" ? tr("kontinuerligt") : r === 1 ? tr("rapport varje timme") : tr("rapport var {n}:e timme", { n: r }));
  // The state in a few words, for a list row (§7.1: "pågår · slut 19 dec").
  function projStateWord(p) {
    const s = p.state;
    if (s === "sent") return p.round && p.round.from_me ? tr("väntar på {name}", { name: p.friend_name }) : tr("väntar på dig");
    return tr({ starting: "startar", started: "pågår", paused: "pausat", done: "klart", ended: "tiden är ute", stopped: "stoppat", declined: "nej tack" }[s] || s);
  }
  // What changed since the round before (§4.3): "Don ändrade: slut 12 dec → 19 dec · BRIEF: 3 nya rader · 2 nya filer".
  function projChangeList(changes) {
    return (changes || []).map((c) => {
      if (c.what === "deadline") return tr("slut {a} → {b}", { a: projDay(c.from), b: projDay(c.to) });
      if (c.what === "report_every") return tr("{a} → {b}", { a: reportShort(c.from), b: reportShort(c.to) });
      if (c.what === "name") return tr("namn ”{a}” → ”{b}”", { a: c.from, b: c.to });
      if (c.what === "description") return tr("ny beskrivning");
      if (c.what === "tz") return tr("tidszon {a} → {b}", { a: c.from, b: c.to });
      if (c.what === "brief") {
        if (c.added === null || c.added === undefined) return tr("BRIEF ändrad");
        const b = [];
        if (c.added) b.push(tr(c.added === 1 ? "{n} ny rad" : "{n} nya rader", { n: c.added }));
        if (c.removed) b.push(tr(c.removed === 1 ? "{n} rad borttagen" : "{n} rader borttagna", { n: c.removed }));
        return "BRIEF: " + (b.join(", ") || tr("ändrad"));
      }
      if (c.what === "files") {
        const b = [];
        if (c.added) b.push(tr(c.added === 1 ? "{n} ny fil" : "{n} nya filer", { n: c.added }));
        if (c.removed) b.push(tr(c.removed === 1 ? "{n} fil borttagen" : "{n} filer borttagna", { n: c.removed }));
        return b.join(", ");
      }
      return "";
    }).filter(Boolean).join(" · ");
  }
  function projChanges(p, changes, who) {
    const list = projChangeList(changes);
    return list ? tr("{name} ändrade: {what}", { name: who, what: list }) : "";
  }
  // A file of a friend's round as the airlock found it, once the round was opened (§4.3): the held delivery with the same bytes.
  // The airlock's colour of a friend's round file: on the row itself (null until the round is opened).
  const projColour = (p, f) => f.colour || null;
  // What the friend's project asks of the owner, for Waiting and the one button (§7.1). Clashes never.
  function projectAsks() {
    const out = [];
    projects().forEach((p) => {
      if (p.state === "sent" && p.round && !p.round.from_me && projCan(p, "projects/start")) out.push({ p, kind: "round" });
      if (p.change && !p.change.from_me && projCan(p, "projects/change_answer")) out.push({ p, kind: "change" });
      if (p.extend_asked && projCan(p, "projects/extend_answer")) out.push({ p, kind: "extend" });
      if (p.drops && (p.drop_list || []).length && projCan(p, "projects/publish_drops")) out.push({ p, kind: "drops" });
      if (p.rebind && projCan(p, "projects/rebind")) out.push({ p, kind: "rebind" });
      // The friend's changes the owner's level held (§2.2): one row, the owner's press; a lan screen only discards.
      if ((p.waiting_items || []).length && !state.me.lan) out.push({ p, kind: "held" });
    });
    return out;
  }
  // The title of a friend's round: a new project, or ideas added (§4.1).
  const roundTitle = (p) => (p.round && p.round.n > 1 ? tr("{name} lade till idéer i {project}", { name: p.friend_name, project: p.name }) : tr("Nytt projekt från {name}", { name: p.friend_name }));
  // One ask as a row, the same in Waiting and on the project page.
  function projAskHtml(a, inPage) {
    const p = a.p, id = esc(p.id);
    if (a.kind === "round") return `<div class="meeting" data-proj-row="${id}"><div><b>${esc(roundTitle(p))}</b>${p.round.n > 1 ? "" : `<div class="small">${esc(p.name)}</div>`}<div class="small">${esc(projChanges(p, p.round.changes, p.friend_name))}</div></div>${inPage ? "" : `<div><button data-proj="go" data-proj-id="${id}">${esc(tr("Öppna"))}</button></div>`}</div>`;
    if (a.kind === "change") return `<div class="meeting" data-proj-row="${id}"><div>${esc(tr("{name} vill ändra uppdraget: {what}", { name: p.friend_name, what: projChangeList(p.change.changes) || "…" }))}<div class="small">${esc(p.name)}</div></div><div><button data-proj="change_answer" data-proj-id="${id}" data-yes="1" data-hash="${esc(p.change.hash)}">${esc(tr("Godta"))}</button> <button class="quiet" data-proj="change_answer" data-proj-id="${id}" data-yes="0" data-hash="${esc(p.change.hash)}">${esc(tr("Nej"))}</button></div></div>`;
    if (a.kind === "extend") return `<div class="meeting" data-proj-row="${id}"><div>${esc(tr("{name} ändrade deadline till {date}. Du också?", { name: p.friend_name, date: projDay(p.extend_asked) + " " + projTime(p.extend_asked, null) }))}<div class="small">${esc(p.name)}</div></div><div><button data-proj="extend_answer" data-proj-id="${id}" data-yes="1" data-deadline="${esc(p.extend_asked)}">${esc(tr("Ja"))}</button> <button class="quiet" data-proj="extend_answer" data-proj-id="${id}" data-yes="0">${esc(tr("Nej"))}</button></div></div>`;
    if (a.kind === "drops") {
      const list = p.drop_list || [];
      return `<div class="meeting" data-proj-row="${id}"><div>${esc(tr("{n} nya filer i {project}: dela med {name}?", { n: list.length, project: p.name, name: p.friend_name }))}<div class="small">${list.slice(0, 5).map((x) => esc(x.path)).join(", ")}${list.length > 5 ? " …" : ""}</div></div><div><button data-proj="drops" data-proj-id="${id}" data-yes="1">${esc(tr("Ja"))}</button> <button class="quiet" data-proj="drops" data-proj-id="${id}" data-yes="0">${esc(tr("Nej"))}</button></div></div>`;
    }
    if (a.kind === "held") {
      const items = p.waiting_items || [];
      const rows = items.map((w) => `<div class="projFile" data-held="${esc(w.wid)}"><span><span class="dot ${esc(w.colour || "yellow")}"></span>${esc(w.path)}<span class="small"> · ${esc(kb(w.size || 0))}${(w.findings || []).length ? " · " + (w.findings || []).slice(0, 2).map((f) => esc(trServer(String(f)))).join(", ") : ""}</span></span><button class="quiet tiny danger" data-proj="held_discard" data-proj-id="${id}" data-wid="${esc(w.wid)}">${esc(tr("Kasta"))}</button></div>`).join("");
      return `<div class="meeting" data-proj-row="${id}"><div><b>${esc(p.name)}</b>${rows}</div><div>${state.me.lan ? "" : `<button data-proj="held_release" data-proj-id="${id}">${esc(tr("Släpp in {name}s ändringar ({n})", { name: p.friend_name, n: items.length }))}</button>`}</div></div>`;
    }
    if (a.kind === "rebind") return `<div class="meeting" data-proj-row="${id}"><div>${esc(tr("{name} har ny adress: fortsätt projektet {project}?", { name: p.friend_name, project: p.name }))}<div class="mono">${esc(p.rebind)}</div></div><div><button data-proj="rebind" data-proj-id="${id}" data-yes="1">${esc(tr("Ja"))}</button> <button class="quiet" data-proj="rebind" data-proj-id="${id}" data-yes="0">${esc(tr("Nej"))}</button></div></div>`;
    return "";
  }
  // The line a project shows of itself (§4.1), from this side.
  function projHeadLine(p) {
    const s = p.state;
    const name = p.friend_name;
    if (s === "sent") return p.round && p.round.from_me ? tr("Skickat till {name} · väntar", { name }) : roundTitle(p);
    if (s === "starting") return p.round && p.round.from_me ? tr("{name} startade · din dator bekräftar", { name }) : tr("Startat · väntar på att {name} ser det", { name });
    if (s === "started") return tr("Pågår · slut {date}", { date: projWhen(p, p.deadline) }) + (p.ai && p.ai.friend_last_report ? " · " + tr("{name}s rapport {time}", { name, time: aiWhen(p.ai.friend_last_report) }) : "");
    if (s === "paused") return p.paused_by === "me" ? tr("Pausat av dig") : tr("Pausat av {name}", { name });
    if (s === "done") return tr("Agenterna är klara.");
    if (s === "ended") return tr("Tiden är ute {date}.", { date: projDay(p.my_deadline || p.deadline) });
    // A phone while the computer is off (p.known false) does not know who stopped: it says no name.
    if (s === "stopped") return p.stopped_by ? tr("Stoppat av {name}. Filerna finns kvar hos er båda.", { name: p.stopped_by === "me" ? tr("dig") : name }) : tr("Stoppat");
    if (s === "declined") return p.stopped_by === "me" ? tr("Du sa nej tack") : p.stopped_by ? tr("{name} sa nej tack", { name }) : tr("Nej tack");
    return s;
  }
  // A hard fault or a race the agent noted (the module's NOTICES), as one line (§3.2, §4.1, §4.2).
  const PROJ_NOTICE = {
    wrong_place: "Något från {name} kom på fel plats. Projektet är pausat.",
    signature: "Något från {name} kom på fel plats. Projektet är pausat.", // a control item not signed by the friend: the same hard fault, the same line
    full: "Projektet är fullt. Pausat.",
    not_visible: "{name} syns inte i projektet just nu. Pausat.",
    raced: "{name} ändrade under tiden. Se det nya.",
    changed: "{name} ändrade uppdraget. Det gäller nu.",
    expired: "Omgången gick ut: 14 dagar utan svar."
  };
  // The friend's level as it touches the project (§2.2, §4.4).
  const projLevel = (p) => { const c = state.contacts.filter((x) => x.dap_id === p.friend)[0]; return c && hasLevel(c) ? levelNow(c) : c ? levelNow(c) : 1; };
  // The summary before Start (§4.4): three lines, the rest behind Visa allt.
  function projSummaryHtml(p, far) {
    const r = p.round;
    const files = r.files || [];
    const name = p.friend_name;
    const me = state.me.display_name;
    const by = r.n > 1 ? tr("brief av {a} och {b}", { a: me, b: name }) : tr("brief av {a}", { a: name });
    const lv = projLevel(p);
    const lines = [
      // A phone while the computer is off knows the name and the deadline, not the round's files (r.known false).
      r.known === false ? `<b>${esc(p.name || p.friend_name)}</b> · <b>${esc(tr("till {date}", { date: projWhen(p, p.deadline) }))}</b>`
        : `<b>${esc(p.name)}</b>, ${esc(by)}, ${esc(tr(files.length === 1 ? "{n} fil" : "{n} filer", { n: files.length }))} · <b>${esc(tr("till {date}", { date: projWhen(p, p.deadline) }))}</b> · ${esc(reportShort(p.report_every))}`,
      esc(tr(far ? "Ingen AI än: välj på datorn" : "Ingen AI arbetar för dig än")),
      esc(tr("DAP-Share ser inte vad det kostar. Slutdatumet, Pausa och Stoppa är bromsen. Inget körs."))
    ];
    // §4.4: a line that applies replaces the second line (the summary stays three lines); on a phone
    // "Ingen AI än: välj på datorn" holds it (attacker-ATK-01), and the level is under Visa allt.
    // My AI named (§4.4): who reads it and where it goes, in the second line's place.
    const aiLine = !far ? projAiSentence(p) : "";
    if (aiLine) lines[1] = esc(aiLine);
    if (lv < 3 && !far) lines[1] = esc(tr("På nivå 1–2 väntar {name}s ändringar på ditt tryck; agenterna kan inte arbeta utan avbrott.", { name })) + (!far && !state.me.lan && levelMax() >= 3 ? ` <button class="quiet tiny danger" data-level="3" data-level-for="${esc(p.friend)}">${esc(tr("Nivå 3 för {name}", { name }))}</button>` : "");
    // §6.5: a project holding a program says not to give its AI a shell, always shown (not behind Visa allt).
    if (files.some((f) => f.kind === "PROGRAM" || f.executable)) lines.push(`<span id="projNoShell">${esc(tr("Ge inte projektets AI ett skal på din dator. Använd claude.ai eller en schemalagd uppgift i molnet."))}</span>`);
    let all = "";
    if (projAllOpen) {
      const mine = files.filter((f) => f.by_me).length;
      const reds = files.filter((f) => !f.by_me && projColour(p, f) === "red");
      const redOut = reds.filter((f) => !projRed[f.sha256]).length;
      all = `<div class="small" id="projAll">`
        + `<div class="projLine">${esc(tr("Filer: {a} från {name} · {b} från dig", { a: files.length - mine, b: mine, name }))}</div>`
        + (redOut ? `<div class="projLine">${esc(tr(redOut === 1 ? "{n} röd från {name} tas inte med" : "{n} röda från {name} tas inte med", { n: redOut, name }))}</div>` : "")
        + reds.map((f) => `<label class="chk"><input type="checkbox" data-proj-red="${esc(f.sha256)}"${projRed[f.sha256] ? " checked" : ""}> ${esc(tr("Ta med {file} ändå", { file: f.path }))}${f.executable && lv < 3 ? " " + esc(tr("(ett program: tas med som .dap-held, öppnas inte av sig själv)")) : ""}</label>`).join("")
        + (aiLine && lv < 3 ? `<div class="projLine">${esc(aiLine)}</div>` : "")
        + `<div class="projLine">${esc(tr(lv === 3 ? "{name}s ändringar: går rakt in (nivå 3)" : lv === 2 ? "{name}s ändringar: gröna går rakt in (nivå 2)" : "{name}s ändringar: väntar på ditt tryck (nivå 1)", { name }))}</div>`
        + `</div>`;
    }
    // [Välj AI] (§4.4): the computer's own screen only (projects/ai is OWN_ONLY); a phone says Ingen AI än.
    const pick = projCan(p, "projects/ai") && !far ? ` <button class="quiet tiny" id="projSummaryAi" data-proj="ai_open" data-proj-id="${esc(p.id)}" style="margin-top:8px">${esc(tr("Välj AI"))}</button>` : "";
    return `<div class="projSummary"><b>${esc(tr("Det här får agenterna"))}</b><ul>${lines.map((l) => `<li>${l}</li>`).join("")}</ul>${all}<button class="quiet tiny" data-proj="all" style="margin-top:8px">${esc(tr(projAllOpen ? "Visa mindre" : "Visa allt"))}</button>${pick}</div>`
      + (projAiOpen === p.id ? projAiPickHtml(p) : "");
  }
  // The round's files (§4.3): names, sizes and, once opened, the airlock's colour; one green text or image may be read.
  function projRoundFilesHtml(p, files) {
    return files.map((f) => {
      const colour = f.by_me ? null : projColour(p, f);
      const readable = !f.by_me && colour === "green" && (f.kind === "DOCUMENT" || f.kind === "IMAGE") && !f.executable && projCan(p, "projects/peek");
      const who = f.by_me ? tr("från dig") : tr("från {name}", { name: p.friend_name });
      return `<div class="projFile"><span>${colour ? `<span class="dot ${esc(colour)}"></span>` : ""}${esc(f.path)}<span class="small"> · ${esc(kb(f.size || 0))} · ${esc(who)}</span></span>${readable ? `<button class="quiet tiny" data-proj="peek" data-proj-id="${esc(p.id)}" data-sha="${esc(f.sha256)}">${esc(tr("Läs"))}</button>` : ""}</div>`
        + (projPeek && projPeek.id === p.id && projPeek.sha256 === f.sha256 ? projPeekHtml() : "");
    }).join("");
  }
  // A file opened in a round: text through esc(), an image as an image (never SVG, never HTML).
  const PEEK_TYPES = { "image/png": 1, "image/jpeg": 1, "image/gif": 1, "image/webp": 1 };
  function projPeekHtml() {
    const x = projPeek;
    if (x.kind === "image" && PEEK_TYPES[x.type] && /^[A-Za-z0-9+/=]+$/.test(x.data || "")) return `<div class="projPeek"><img alt="" src="data:${x.type};base64,${x.data}"></div>`;
    return `<pre class="projText projPeek">${esc(x.text || "")}</pre>`;
  }
  function renderProjects(far) {
    const has = state.projects !== undefined;
    const list = projects();
    $("goProjects").hidden = !has;
    $("goProjectsWord").textContent = list.length ? tr("Projekt ({n})", { n: list.length }) : tr("Projekt");
    if (!has) { if (view === "projects" || view === "project") go("share"); return; }
    setHtml($("projectList"), list.length ? list.map((p) => `<button class="frow" data-proj="go" data-proj-id="${esc(p.id)}"><span class="fname">${esc(p.name || p.friend_name)}</span><span class="small">${esc([p.friend_name, tr("till {date}", { date: projDay(p.deadline) }), projStateWord(p)].join(" · "))}${working(p)}</span></button>`).join("")
      : `<div class="empty">${esc(tr("Inga projekt än. Ett projekt startas från en väns sida i Vänner."))}</div>`);
    renderProject(far);
  }
  function renderProject(far) {
    $("projectForm").hidden = !projForm;
    $("projectPage").hidden = !!projForm;
    if (projForm) {
      // After *Lägg till från telefonen* the list is asked for again now and then, so the new file shows.
      if (projForm.relist && Date.now() - (projForm.listedAt || 0) > 4000) projFormPlaces();
      return projFormCount();
    }
    const p = projById(projOpen);
    if (!p) { if (view === "project") { projOpen = null; go("projects"); } return; }
    const id = esc(p.id);
    const before = p.state === "sent" || p.state === "starting";
    const r = p.round;
    $("projHead").setAttribute("data-id", p.id);
    setHtml($("projHead"), `<div class="projHead">${esc(projHeadLine(p))}${working(p)}</div><div class="small">${esc(p.name)} · ${esc(p.friend_name)}${p.state === "sent" || p.state === "starting" ? "" : " · " + esc(tr("till {date}", { date: projDay(p.deadline) }))
      + (p.friend_deadline && p.my_deadline && projDay(p.friend_deadline) !== projDay(p.my_deadline) && p.state !== "stopped" ? " · " + esc(tr("{name}: till {date}", { name: p.friend_name, date: projDay(p.friend_deadline) })) : "")}</div>`
      + (waitAi(p) ? `<div class="small projLine" id="projWaitAi">${esc(waitAi(p))}</div>` : "")
      + (projProgress(p) ? `<div class="small projLine" id="projProgress">${esc(projProgress(p))}</div>` : ""));
    setHtml($("projNotice"), (p.notice && PROJ_NOTICE[p.notice] ? `<div class="paused" id="projNoticeLine"><span>${esc(tr(PROJ_NOTICE[p.notice], { name: p.friend_name }))}</span></div>` : "")
      // A press on this phone that waits for the computer (docs/AGENTS.md §4.5, docs/CLOUD.md §10.12).
      + (p.device_pending ? `<div class="small projLine" id="projPending">${esc(tr("Görs när datorn är på"))}</div>` : ""));
    // What waits for this owner here: a change round, an extension, the Finder's files, a new address.
    setHtml($("projAsk"), projectAsks().filter((a) => a.p.id === p.id && a.kind !== "round").map((a) => projAskHtml(a, true)).join("")
      + (p.change && p.change.from_me ? `<div class="small projLine">${esc(tr("Väntar på att {name} godtar ändringen av uppdraget.", { name: p.friend_name }))}</div>` : ""));
    // Before Start: the round, what changed, its BRIEF as text, its files; the summary and the three presses.
    let roundHtml = "";
    if (before && r) {
      const files = r.files || [];
      roundHtml = (r.from_me ? "" : `<div class="projLine">${esc(projChanges(p, r.changes, p.friend_name))}</div>`)
        + (p.description ? `<div class="projLine small">${esc(p.description)}</div>` : "")
        + (typeof r.brief === "string" ? `<pre class="projText" id="projBrief">${esc(r.brief)}</pre>` : !r.from_me && projCan(p, "projects/open_round") ? `<button class="quiet" data-proj="open" data-proj-id="${id}">${esc(tr("Öppna omgången"))}</button> <span class="small">${esc(tr("BRIEF och filer hämtas förseglade."))}</span>` : "")
        + (files.length ? `<div id="projRoundFiles">${projRoundFilesHtml(p, files)}</div>` : "")
        + (!r.from_me && r.expires ? `<div class="small projLine">${esc(tr("Gäller till {date}", { date: projDay(r.expires) }))}</div>` : "");
    }
    setHtml($("projRound"), roundHtml);
    const answering = p.state === "sent" && r && !r.from_me;
    setHtml($("projSummary"), answering ? projSummaryHtml(p, far) : "");
    let decide = "";
    if (answering) {
      if (projCan(p, "projects/start")) decide += `<button id="projStartBtn" data-proj="${far ? "start_ask" : "start"}" data-proj-id="${id}" data-hash="${esc(r.hash)}">${esc(tr("Starta samarbetet"))}</button>`;
      if (projCan(p, "projects/send")) decide += `<button class="quiet" id="projAddBtn" data-proj="ideas" data-proj-id="${id}">${esc(tr("Lägg till"))}</button>`;
      if (projCan(p, "projects/decline")) decide += `<button class="quiet" id="projNoBtn" data-proj="decline" data-proj-id="${id}">${esc(tr("Nej tack"))}</button>`;
    } else if (p.state === "sent" && r && r.from_me) {
      if (projCan(p, "projects/send")) decide += `<button class="quiet" id="projEditBtn" data-proj="replace" data-proj-id="${id}">${esc(tr("Ändra"))}</button>`;
      if (projCan(p, "projects/cancel")) decide += `<button class="danger" id="projCancelBtn" data-proj="cancel" data-proj-id="${id}">${esc(tr("Avbryt projektet"))}</button>`;
    }
    if (projStartAsk === p.id && answering) decide = `<div class="levelAsk" id="projStartAsk"><span>${esc(tr("Starta samarbetet med {name}? Ingen AI än: välj på datorn", { name: p.friend_name }))}</span><span><button data-proj="start" data-proj-id="${id}" data-hash="${esc(r.hash)}">${esc(tr("Ja, starta"))}</button> <button class="quiet" data-proj="start_no">${esc(tr("Nej"))}</button></span></div>`;
    setHtml($("projDecide"), decide);
    // After Start: the files tile, Pausa and Stoppa (Fortsätt only for the one who paused), the rest under Mer.
    const after = !before && p.state !== "declined";
    const clashes = p.clashes || [];
    const tileWord = esc(tr(p.files === 1 ? "{n} fil" : "{n} filer", { n: p.files || 0 }));
    const tileOpen = far && FOLDER && typeof p.place === "string" && /^project:[0-9a-f]{16}$/.test(p.place);
    setHtml($("projFiles"), after ? `<div class="projSummary" id="projTile">${tileOpen ? `<button class="quiet" id="projFilesBtn" data-proj="files" data-proj-id="${id}"><b>${tileWord}</b></button>` : `<b>${tileWord}</b>`}`
      + (p.folder ? `<div class="mono">${esc(p.folder)}</div>` : "")
      + (p.folder && projCan(p, "projects/folder") ? `<button class="quiet tiny" id="projFolderBtn" data-proj="folder" data-proj-id="${id}" style="margin-top:8px" title="${esc(tr("Öppnar projektets mapp med filerna i Finder."))}">${esc(tr("Projektets filer"))}</button>` : "")
      + (p.waiting ? `<div class="small projLine">${esc(tr(p.waiting === 1 ? "1 ändring från {name} väntar på ditt ja" : "{n} ändringar från {name} väntar på ditt ja", { n: p.waiting, name: p.friend_name }))}</div>` : "")
      + (projCan(p, "projects/view") ? (p.html || []).map((f) => `<div class="projFile" data-html="${esc(f.path)}"><span>${esc(f.path)}<span class="small"> · ${esc(kb(f.size || 0))} · ${esc(f.by_me ? tr("från dig") : tr("från {name}, öppnas inte av DAP-Share", { name: p.friend_name }))}</span></span><button class="quiet tiny" data-proj="view" data-proj-id="${id}" data-path="${esc(f.path)}">${esc(tr("Visa"))}</button></div>`).join("") : "")
      + clashes.map((c) => `<div class="projFile" data-clash="${esc(c.path)}"><span>${esc(c.path)} <span class="small">· ${esc(tr("2 versioner"))}</span></span>${projCan(p, "projects/keep_version") ? `<span><button class="quiet tiny" data-proj="keep" data-proj-id="${id}" data-path="${esc(c.path)}" data-sha="${esc(c.sha256)}">${esc(tr("Behåll den här"))} · ${esc(tr("skrivet av {name}", { name: c.by_me ? state.me.display_name : p.friend_name }))}</button> <button class="quiet tiny" data-proj="keep" data-proj-id="${id}" data-path="${esc(c.path)}" data-sha="${esc(c.copy_sha256 || "")}">${esc(tr("Behåll den här"))} · ${esc(tr("skrivet av {name}", { name: c.by_me ? p.friend_name : state.me.display_name }))}</button></span>` : ""}</div>`).join("")
      + `</div>` : "");
    setHtml($("projGh"), p.state !== "declined" ? ghTileHtml(p, far) : "");
    ghRestore();
    setHtml($("projAiLine"), after ? projAiLineHtml(p, far) + (projAiOpen === p.id && p.state !== "sent" ? projAiPickHtml(p) : "") : "");
    setHtml($("projProposal"), after ? projProposalHtml(p) : "");
    const extendHere = p.state === "ended" || p.state === "done"; // Ändra deadline is the thing to do there, not under Mer
    let life = "";
    if (after) {
      if (projCan(p, "projects/resume")) life += `<button id="projResumeBtn" data-proj="resume" data-proj-id="${id}">${esc(tr("Fortsätt"))}</button>`;
      if (projCan(p, "projects/change")) life += `<button class="quiet" id="projChangeBtn" data-proj="change" data-proj-id="${id}">${esc(tr("Ändra uppdraget"))}</button>`;
      if (projCan(p, "projects/pause")) life += `<button class="quiet" id="projPauseBtn" data-proj="pause" data-proj-id="${id}">${esc(tr("Pausa"))}</button>`;
      if (extendHere && projCan(p, "projects/extend") && projExtendOpen !== p.id) life += `<button id="projExtendNow" data-proj="extend_open" data-proj-id="${id}">${esc(tr("Ändra deadline"))}</button>`;
    }
    if ((after || p.state === "starting") && projCan(p, "projects/stop")) life += `<button class="danger" id="projStopBtn" data-proj="stop_ask" data-proj-id="${id}">${esc(tr("Stoppa"))}</button>`;
    if (after && extendHere && projExtendOpen === p.id && projCan(p, "projects/extend")) life += projExtendHtml(p);
    const reps = after && p.reports ? p.reports : [];
    let lastAt = -1; for (let i = reps.length - 1; i >= 0; i--) { if (reps[i].indexOf("  ") !== 0) { lastAt = i; break; } }
    if (lastAt >= 0) life += `<div class="projLast" id="projLast"><div class="small">${esc(tr("Senaste rapporten"))}</div><pre class="projText">${esc(reps.slice(lastAt).map((l) => projReportLine(p, l)).join("\n"))}</pre></div>`;
    // Notes are read here, newest first (SCREEN.md §2.12): eight, then the rest at a press.
    const notes = after && p.notes ? p.notes.slice().reverse() : [];
    if (notes.length) life += `<div class="projLast" id="projNotesBox"><div class="small">${esc(tr("Anteckningar"))}</div><pre class="projText" id="projNotes">${esc((projNotesAll === p.id ? notes : notes.slice(0, 8)).join("\n"))}</pre>`
      + (notes.length > 8 && projNotesAll !== p.id ? `<button class="quiet tiny" id="projNotesMore" data-proj="notes_all" data-proj-id="${id}">${esc(tr("Visa fler"))}</button>` : "") + `</div>`;
    setHtml($("projLife"), life);
    setHtml($("projStopAsk"), projStopAsk === p.id ? `<div class="levelAsk" id="projStopQ"><span>${esc(tr("Stoppa projektet? Agenterna når det inte mer. Mappen blir kvar hos er båda."))}</span><span><button class="danger" data-proj="stop" data-proj-id="${id}">${esc(tr("Ja, stoppa"))}</button> <button class="quiet" data-proj="stop_no">${esc(tr("Nej"))}</button></span></div>` : "");
    // Mer (§7.1): notes, reports, the last-heard lines, Välj AI, Kopiera schemat, Ändra deadline, a change round.
    let more = "";
    if (after) {
      if (p.reports && p.reports.length) more += `<h3 class="how">${esc(tr("Rapporter"))}</h3><pre class="projText" id="projReports">${esc(p.reports.map((l) => projReportLine(p, l)).join("\n"))}</pre>`;
      more += projHeardHtml(p);
      if (projCan(p, "projects/ai") && !far) more += `<button class="quiet full" id="projAiBtn" data-proj="ai_open" data-proj-id="${id}">${esc(p.ai && p.ai.conn ? tr("Välj AI · nu {ai}", { ai: p.ai.name || "" }) : tr("Välj AI"))}</button>`;
      if (p.ai && p.ai.conn && (p.ai.schedule || projCan(p, "projects/only_dap"))) more += projScheduleOpen === p.id ? projScheduleHtml(p) : `<button class="quiet full" id="projScheduleBtn" data-proj="schedule" data-proj-id="${id}">${esc(tr("Kopiera schemat"))}</button>`;
      if (!extendHere && projCan(p, "projects/extend")) more += projExtendOpen === p.id ? projExtendHtml(p) : `<button class="quiet full" id="projExtendBtn" data-proj="extend_open" data-proj-id="${id}">${esc(tr("Ändra deadline"))}</button>`;
    }
    // GitHub (docs/GITHUB.md): offered by the agent only on the computer's own screen, also before Start.
    if (ghOffered() && projCan(p, "github/connect") && !(gh && gh.on === p.id)) more += `<button class="quiet full" id="ghConnectBtn" data-gh="connect" data-proj-id="${id}">${GH_LOGO} ${esc(tr("Koppla GitHub"))}</button>`;
    if (projCan(p, "github/disconnect") && ghDropAsk !== p.id) more += `<button class="quiet full" id="ghDropBtn" data-gh="drop_ask" data-proj-id="${id}">${GH_LOGO} ${esc(tr("Koppla bort GitHub"))}</button>`;
    // Ta bort projektet (SCREEN.md §2.10): last under Mer, in every state; asked twice.
    if (projCan(p, "projects/remove")) more += projRemoveAsk === p.id
      ? `<div class="levelAsk" id="projRemoveQ"><span>${esc(tr(p.state === "stopped" || p.state === "declined" ? "Ta bort projektet härifrån? Mappen blir kvar." : "Ta bort projektet? Det avslutas för er båda och försvinner härifrån. Mappen blir kvar."))}</span><span><button class="danger" data-proj="remove" data-proj-id="${id}">${esc(tr("Ja, ta bort"))}</button> <button class="quiet" data-proj="remove_no">${esc(tr("Nej"))}</button></span></div>`
      : `<button class="quiet full" id="projRemoveBtn" data-proj="remove_ask" data-proj-id="${id}">${esc(tr("Ta bort projektet"))}</button>`;
    $("projMore").hidden = !more;
    $("projMore").classList.toggle("open", projMoreOpen);
    $("projMoreBody").hidden = !more || !projMoreOpen;
    setHtml($("projMoreBody"), more);
  }
  // Ändra deadline (§4.5): the owner's own side moves at once; if the friend has not extended, they are told first.
  function projExtendHtml(p) {
    const old = Date.parse(p.my_deadline || p.deadline);
    const base = projExtendBase || Date.now(); // fixed when Ändra deadline was pressed: the field is not drawn over while the owner chooses
    const friendAhead = p.friend_deadline && Date.parse(p.friend_deadline) > (isNaN(old) ? 0 : old);
    return `<div class="levelAsk" id="projExtendBox"><span>${friendAhead ? "" : esc(tr("{name} har inte ändrat deadline. Din AI arbetar ensam på ditt abonnemang.", { name: p.friend_name })) + "<br>"}<input type="datetime-local" id="projExtendIn" value="${esc(localInput(base + 7 * 86400000))}" max="${esc(localInput(base + 30 * 86400000))}"></span><span><button data-proj="extend" data-proj-id="${esc(p.id)}">${esc(tr(friendAhead ? "Ändra deadline" : "Ändra ändå"))}</button> <button class="quiet" data-proj="extend_close">${esc(tr("Avbryt"))}</button></span></div>`;
  }
  // A time for <input type="datetime-local">, in the viewer's local time.
  function localInput(ms) {
    const d = new Date(ms);
    const two = (n) => (n < 10 ? "0" : "") + n;
    return d.getFullYear() + "-" + two(d.getMonth() + 1) + "-" + two(d.getDate()) + "T" + two(d.getHours()) + ":" + two(d.getMinutes());
  }
  // What the form's local time is in UTC, as the agent stores it ("2026-12-20T17:00:00Z"); null if it does not read.
  function inputIso(value) {
    const t = new Date(value).getTime();
    return isNaN(t) ? null : new Date(t).toISOString().replace(/\.\d{3}Z$/, "Z");
  }

  // ---- the form (§7.1, #projectForm): a new project, ideas added to the friend's round, Ändra of
  // my own round, or a change round after Start (§4.6). Drawn once when opened, so typing is never
  // drawn over; only the line with the expected wake-ups follows the fields. ----
  function openProjectForm(mode, friend, id) {
    const p = id ? projById(id) : null;
    const c = state.contacts.filter((x) => x.dap_id === friend)[0];
    const name = p ? p.friend_name : c ? c.display_name : friend;
    const far = !!state.me.remote;
    const t = p || {};
    const r = p && p.round;
    // Whether the round's BRIEF was here when the form was drawn; if not, an untouched empty box is
    // never sent as the BRIEF (the agent then keeps the round's, or says to open the round first).
    projForm = { mode, friend, id, name, briefHere: !!(r && typeof r.brief === "string") };
    // After Start the deadline this side runs to (an Extend moved it past the agreed one): a change
    // that leaves the field as it is changes no deadline.
    const deadline = mode === "new" ? Date.now() + 7 * 86400000 : Date.parse(mode === "change" ? t.my_deadline || t.deadline : t.deadline) || Date.now() + 7 * 86400000;
    const deadlineMax = Math.max(Date.now(), mode === "change" ? deadline : 0) + 30 * 86400000;
    const title = mode === "new" ? tr("Nytt projekt med {name}", { name }) : mode === "change" ? tr("Ändra uppdraget") : mode === "replace" ? tr("Ändra") : tr("Lägg till");
    // On a phone ideas are a short box appended to the BRIEF as "Anna: …" (§3.8); the whole BRIEF is edited on the computer.
    const shortIdeas = far && (mode === "ideas" || mode === "replace");
    const brief = mode === "change" ? (typeof t.task === "string" ? t.task : "") : r && typeof r.brief === "string" ? r.brief : "";
    const report = mode === "new" ? 24 : t.report_every;
    const files = (mode === "ideas" || mode === "replace") && r ? r.files || [] : [];
    setHtml($("projectForm"), `<h2 class="t">${esc(title)}</h2>`
      + `<label class="fld"><span class="small">${esc(tr("Namn"))}</span><input id="projNameIn" maxlength="80" value="${esc(mode === "new" ? "" : t.name || "")}"></label>`
      + `<label class="fld"><span class="small">${esc(tr("Beskrivning"))}</span><textarea id="projDescIn" maxlength="1000" rows="2">${esc(mode === "new" ? "" : t.description || "")}</textarea></label>`
      + (shortIdeas
        ? `<label class="fld"><span class="small">${esc(tr("Dina idéer"))}</span><textarea id="projIdeasIn" maxlength="2000" rows="3"></textarea></label>`
        : mode === "change" && far ? ""
        : `<label class="fld"><span class="small">${esc(tr("Idé (BRIEF)"))}</span><textarea id="projBriefIn" rows="6" maxlength="65536" placeholder="${esc(mode === "change" ? tr("oförändrad") : "")}">${esc(brief)}</textarea></label>`)
      + (mode === "change" ? "" : `<div class="fld" style="margin-bottom:12px"><span class="small">${esc(tr("Lägg till filer"))}</span>`
        + (files.length ? `<div id="projFormHave">${files.map((f) => `<label class="chk"><input type="checkbox" data-keep-path="${esc(f.path)}" checked> ${esc(f.path)} <span class="small">${esc(kb(f.size || 0))}</span></label>`).join("")}</div>` : "")
        + `<div id="projFormFiles" class="small">${esc(tr("hämtar …"))}</div>`
        // On a phone a photo or file from the phone goes into the round through the library (§3.8):
        // the page's files view puts it there, and the list below picks it up.
        + (far && FOLDER ? `<button class="quiet tiny" id="projFromPhone" data-proj="from_phone">${esc(tr("Lägg till från telefonen"))}</button>` : "")
        + `</div>`)
      + `<div class="row"><label class="fld"><span class="small">${esc(tr("Slutdatum"))}</span><input type="datetime-local" id="projDeadlineIn" value="${esc(localInput(deadline))}" max="${esc(localInput(deadlineMax))}"></label>`
      + `<label class="fld"><span class="small">${esc(tr("Rapport"))}</span><select id="projReportIn">${REPORT_EVERY.map((x) => `<option value="${esc(String(x))}"${String(x) === String(report) ? " selected" : ""}>${esc(tr(REPORT_WORD[x]))}</option>`).join("")}</select></label></div>`
      + `<div class="small" id="projWakes"></div>`
      + `<div class="projBtns"><button id="projSendBtn" data-proj="form_send">${esc(tr("Skicka till {name}", { name }))}</button> <button class="quiet" data-proj="form_close">${esc(tr("Avbryt"))}</button></div>`);
    if (mode !== "change") projFormPlaces();
    go("project");
  }
  // The library and the share folder, the only places a round's files come from (§3.2, §7.1).
  async function projFormPlaces() {
    if (projForm) projForm.listedAt = Date.now();
    // What is ticked stays ticked when the list is drawn again (a file added from the phone).
    const ticked = {};
    [].forEach.call(document.querySelectorAll("#projFormFiles input:checked"), (i) => { ticked[i.getAttribute("data-add-place") + "/" + i.getAttribute("data-add-name")] = true; });
    const out = [];
    for (const place of ["library", "share"]) {
      let r = null;
      try { r = await api("GET", "files", { place }); } catch (e) { r = null; }
      ((r && r.files) || []).forEach((f) => out.push({ place, name: f.name, size: f.size }));
    }
    const box = $("projFormFiles");
    if (!box || !projForm) return;
    const WHERE = { library: tr("Bibliotek"), share: tr("Delat") };
    box.innerHTML = out.length ? out.map((f) => `<label class="chk"><input type="checkbox" data-add-place="${esc(f.place)}" data-add-name="${esc(f.name)}"${ticked[f.place + "/" + f.name] ? " checked" : ""}> ${esc(f.name)} <span class="small">${esc(WHERE[f.place])} · ${esc(kb(f.size || 0))}</span></label>`).join("") : esc(tr("Inget i biblioteket eller den delade mappen."));
  }
  // "ungefär 56 väckningar av din AI till 12 dec" (§3.3): from the report time and the deadline.
  function projFormCount() {
    const d = $("projDeadlineIn"), rep = $("projReportIn"), out = $("projWakes");
    if (!d || !rep || !out) return;
    const t = Date.parse(inputIso(d.value) || "");
    const every = rep.value === "continuous" ? 1 : Number(rep.value);
    const n = isNaN(t) ? 0 : Math.max(0, Math.floor((t - Date.now()) / (every * 3600000)));
    out.textContent = isNaN(t) ? "" : tr("ungefär {n} väckningar av din AI till {date}", { n, date: projDay(new Date(t).toISOString()) });
  }
  document.addEventListener("input", (e) => { if (e.target && (e.target.id === "projDeadlineIn" || e.target.id === "projReportIn")) projFormCount(); });
  document.addEventListener("change", (e) => {
    if (e.target && (e.target.id === "projDeadlineIn" || e.target.id === "projReportIn")) projFormCount();
    const only = e.target && e.target.getAttribute ? e.target.getAttribute("data-proj-only") : null;
    if (only) { post("projects/only_dap", { id: only, yes: !!e.target.checked }).then((r) => { if (r && r.error) toast(tr("Gick inte: ") + trServer(r.error)); refresh(); }, () => {}); return; }
    const red = e.target && e.target.getAttribute ? e.target.getAttribute("data-proj-red") : null;
    if (red) { if (e.target.checked) projRed[red] = true; else delete projRed[red]; refresh(true); }
  });
  function projFormBody() {
    const f = projForm;
    const val = (id) => ($(id) ? $(id).value : undefined);
    const body = {};
    const name = val("projNameIn"), desc = val("projDescIn"), brief = val("projBriefIn"), ideas = val("projIdeasIn");
    const deadline = inputIso(val("projDeadlineIn"));
    const rep = val("projReportIn");
    body.name = (name || "").trim();
    body.description = desc || "";
    if (brief !== undefined && (f.mode === "change" || (f.mode !== "new" && !f.briefHere) ? brief.trim() : true)) body.brief = brief;
    if (ideas !== undefined && ideas.trim()) body.ideas = ideas;
    if (deadline) body.deadline = deadline;
    body.tz = myTz();
    body.report_every = rep === "continuous" ? "continuous" : Number(rep);
    if (f.mode !== "change") {
      body.files = [].map.call(document.querySelectorAll("#projFormFiles input:checked"), (i) => ({ place: i.getAttribute("data-add-place"), name: i.getAttribute("data-add-name") }));
      const remove = [].map.call(document.querySelectorAll("#projFormHave input:not(:checked)"), (i) => i.getAttribute("data-keep-path"));
      if (remove.length) body.remove = remove;
    }
    if (f.mode === "new") body.friend = f.friend; else body.id = f.id;
    if (f.mode === "replace") body.replace = true;
    return body;
  }
  // Every project press (§7.3), each through api() by its name; the agent's answer refreshes the screen.
  async function projectPress(b, d) {
    const id = d.projId;
    const say = (r) => { if (r && r.error) { toast(tr("Gick inte: ") + trServer(r.error)); return false; } if (r && r.ok === false) { toast(tr("Gick inte: ") + trServer(r.reason || r.error || "")); return false; } return true; };
    const press = async (name, body) => { let r = null; try { r = await post(name, body); } catch (e) { r = { error: tr("datorn svarar inte") }; } return say(r) ? r || {} : null; };
    switch (d.proj) {
      case "go": projOpen = id; projForm = null; projMoreOpen = false; projAllOpen = false; projPeek = null; projRed = {}; return go("project");
      case "new": return openProjectForm("new", d.friend);
      case "ideas": {
        const p = projById(id);
        if (p && p.round && typeof p.round.brief !== "string" && projCan(p, "projects/open_round")) {
          if (!(await press("projects/open_round", { id }))) return;
          // The friend's BRIEF is fetched sealed after the press: wait for it, so the form never
          // starts from an empty BRIEF and sends that in place of theirs.
          for (let i = 0; i < 40; i++) {
            await refresh();
            const q = projById(id);
            if (!q || !q.round || typeof q.round.brief === "string") break;
            await new Promise((ok) => setTimeout(ok, 500));
          }
        }
        return openProjectForm("ideas", p && p.friend, id);
      }
      case "replace": { const p = projById(id); return openProjectForm("replace", p && p.friend, id); }
      case "change": { const p = projById(id); return openProjectForm("change", p && p.friend, id); }
      case "form_close": { const f = projForm; projForm = null; if (f && f.id) { projOpen = f.id; return refresh(true); } return go(f && f.mode === "new" && f.friend ? "person" : "projects"); }
      case "form_send": {
        const f = projForm;
        if (!f) return;
        const body = projFormBody();
        if (!body.name) return toast(tr("Projektet behöver ett namn"));
        const name = f.mode === "new" ? "projects/new" : f.mode === "change" ? "projects/change" : "projects/send";
        const r = await press(name, body);
        if (!r) return;
        projForm = null;
        projOpen = r.project ? r.project.id : f.id;
        toast(tr(f.mode === "change" ? "Ändrat. Det gäller nu för er båda." : "Skickat till {name}", { name: f.name }));
        return go("project");
      }
      case "from_phone": {
        if (!projForm || !FOLDER) return;
        projForm.relist = true;
        toast(tr("Lägg filen i Bibliotek här, och kryssa sedan i den nedan."));
        await openFolder("library");  // on a remote: the page's files view at the library
        return;
      }
      case "open": await press("projects/open_round", { id }); break;
      case "peek": {
        if (projPeek && projPeek.id === id && projPeek.sha256 === d.sha) { projPeek = null; return refresh(true); }
        const r = await press("projects/peek", { id, sha256: d.sha });
        if (!r) return;
        projPeek = { id, sha256: d.sha, kind: r.kind, text: r.text, type: r.type, data: r.data };
        return refresh(true);
      }
      case "all": projAllOpen = !projAllOpen; return refresh(true);
      // The project's files on a phone (§7.1, §3.8): the page's files view at that place, each fetched when opened.
      case "files": { const p = projById(id); if (p && FOLDER && typeof p.place === "string") await openFolder(p.place); return; }
      case "more": projMoreOpen = !projMoreOpen; return refresh(true);
      case "start_ask": projStartAsk = id; return refresh(true);
      case "start_no": projStartAsk = null; return refresh(true);
      case "start": {
        projStartAsk = null;
        const red = Object.keys(projRed);
        const r = await press("projects/start", red.length ? { id, round_hash: d.hash, red } : { id, round_hash: d.hash });
        if (r) projRed = {};
        break;
      }
      case "decline": await press("projects/decline", { id }); break;
      case "cancel": await press("projects/cancel", { id }); break;
      case "pause": await press("projects/pause", { id }); break;
      case "resume": await press("projects/resume", { id }); break;
      case "stop_ask": projStopAsk = id; return refresh(true);
      case "stop_no": projStopAsk = null; return refresh(true);
      case "stop": projStopAsk = null; await press("projects/stop", { id }); break;
      case "remove_ask": projRemoveAsk = id; return refresh(true);
      case "remove_no": projRemoveAsk = null; return refresh(true);
      case "remove": {
        projRemoveAsk = null;
        if (!(await press("projects/remove", { id }))) break;
        const home = projFromFeed; // opened from home's feed: back to it
        projOpen = null;
        await refresh(true);
        return go(home ? "home" : "projects");
      }
      case "extend_open": {
        const p = projById(id);
        const old = p ? Date.parse(p.my_deadline || p.deadline) : NaN;
        projExtendBase = Math.max(isNaN(old) ? 0 : old, Date.now());
        projExtendOpen = id; projMoreOpen = true; return refresh(true);
      }
      case "extend_close": projExtendOpen = null; return refresh(true);
      case "extend": {
        const at = inputIso($("projExtendIn") ? $("projExtendIn").value : "");
        if (!at) return toast(tr("Välj ett datum"));
        if (await press("projects/extend", { id, deadline: at })) projExtendOpen = null;
        break;
      }
      // Ja agrees to the deadline shown: the agent refuses it if the friend has moved it since
      case "extend_answer": await press("projects/extend_answer", d.yes === "1" ? { id, yes: true, deadline: d.deadline } : { id, yes: false }); break;
      case "change_answer": await press("projects/change_answer", { id, change_hash: d.hash, yes: d.yes === "1" }); break;
      case "drops": { const p = projById(id); await press("projects/publish_drops", { id, paths: ((p && p.drop_list) || []).map((x) => x.path), yes: d.yes === "1" }); break; }
      case "held_release": {
        // One press lets in every change the level held, one at a time, as the agent carries each (§2.2).
        const p = projById(id);
        for (const w of (p && p.waiting_items) || []) if (!(await press("projects/release", { id, wid: w.wid }))) break;
        break;
      }
      case "held_discard": if (d.wid) await press("projects/discard", { id, wid: d.wid }); break;
      case "keep": if (d.sha) await press("projects/keep_version", { id, path: d.path, sha256: d.sha }); break;
      case "rebind": await press("projects/rebind", { id, yes: d.yes === "1" }); break;
      // The owner's AI for this project (§4.4): only a confirmed one; a second friend's project asks first.
      case "ai_open": projAiOpen = projAiOpen === id ? null : id; projAiWarn = null; return refresh(true);
      case "ai_close": projAiOpen = null; projAiWarn = null; return refresh(true);
      case "ai_pick": {
        const conn = d.conn || null;
        const body = { id, conn };
        if (d.override === "1") body.override = true;
        let r = null;
        try { r = await post("projects/ai", body); } catch (e) { r = { error: tr("datorn svarar inte") }; }
        // §4.4's warning is an answer, not a failure: the agent asks before one AI carries two friends' projects.
        if (r && r.ok === false && r.ask === "other_friend") { projAiWarn = { id, conn: r.conn, other: r.other, friend: r.friend }; return refresh(true); }
        if (!say(r)) break;
        projAiOpen = null; projAiWarn = null;
        if (conn) delete aiNone[id]; else aiNone[id] = true;
        try { localStorage.setItem("beta-dap_ai_none", JSON.stringify(aiNone)); } catch (e) {}
        break;
      }
      // [Kopiera schemat] (§5.1): the ready text to the clipboard, then the steps and the one-connector tick.
      case "notes_all": projNotesAll = id; return refresh(true);
      // [Kopiera texten] (SCREEN.md §2.12): what to paste into the AI so that it begins now.
      case "wake": { const p = projById(id); if (p && p.ai && p.ai.schedule) { const ok = await copyText(p.ai.schedule); toast(tr(ok ? "Kopierat. Klistra in det i din AI." : "Markera texten och kopiera den själv")); } return; }
      case "schedule": {
        const p = projById(id);
        projScheduleOpen = id; projMoreOpen = true;
        if (p && p.ai && p.ai.schedule) { const ok = await copyText(p.ai.schedule); toast(tr(ok ? "Schemat är kopierat." : "Markera texten och kopiera den själv")); }
        return refresh(true);
      }
      case "brief_answer": await press("projects/brief_answer", { id, yes: d.yes === "1" }); break;
      // An HTML result (§2.4): only in DAP-Share's own viewer, its own origin, in a new tab; never in this page.
      case "folder": { const r = await press("projects/folder", { id }); if (r && !r.ok) toast(tr("Mappen gick inte att öppna")); return; }
      case "view": {
        const r = await press("projects/view", { id, path: d.path });
        if (r && typeof r.url === "string" && /^http:\/\/127\.0\.0\.1:\d+\/v\/[A-Za-z0-9_-]+$/.test(r.url)) window.open(r.url, "_blank", "noopener,noreferrer");
        return;
      }
      default: return;
    }
    return refresh();
  }

  // ---- AI connections for projects (docs/AGENTS.md §1.3, §4.4, §5, §7.1). The agent says what each
  // connection is (`state.ai`) and per project which AI works for this side (`p.ai`). Naming,
  // confirming, renaming and a new line are the computer's own screen's (OWN_ONLY); a phone and a
  // screen on the local network may only remove. A connection is always pressed by its id, never
  // found by its name. Its name is the owner's, the word the agent's: both through esc(). ----
  let aiFresh = null;          // the line just made by ai/connect_local: shown once, forgotten when the page is left
  let aiRemoveAsk = null;      // the connection whose Ta bort was pressed once (asked twice, §1.3)
  let aiRenameOpen = null;     // the connection whose name is being changed
  let projAiOpen = null;       // the project whose Välj AI list is open
  let projAiWarn = null;       // §4.4's warning: { id, conn, other, friend }
  let projNotesAll = null; // the project whose Visa fler was pressed
  let projScheduleOpen = null; // the project whose Kopiera schemat was pressed
  // "Ingen AI" chosen for a project on this screen: home does not ask again for it.
  let aiNone = {};
  try { aiNone = JSON.parse(localStorage.getItem("beta-dap_ai_none") || "{}") || {}; } catch (e) { aiNone = {}; }
  const aiConns = () => (state && state.ai && state.ai.connections) || [];
  const aiById = (id) => aiConns().filter((c) => c.id === id)[0];
  const aiConfirmed = () => aiConns().filter((c) => c.confirmed);
  // Where the owner's AI sends what it reads (§4.4), by the connection's kind; a kind not known names no company.
  // The app the owner makes the scheduled task in, by the connection's vendor (§5.1).
  const AI_APP = { claude: "Claude-appen", "claude-code": "Claude Code", codex: "Codex", antigravity: "Antigravity", chatgpt: "ChatGPT", perplexity: "Perplexity" };
  // The app a project's AI runs in, as the schedule and stop lines name it. Through the AI door Claude is
  // "Claude" (its cloud, not the Mac app), and a connection the door could not name (no CIMD client id yet,
  // so vendor "other") whose callback came from claude.ai is Claude too (step 7's review). "" when unknown.
  function aiAppOf(a) {
    const c = a && a.conn ? aiById(a.conn) : null;
    const remote = (a && a.door === "remote") || (c && c.door === "remote");
    const vendor = a && AI_APP[a.vendor] ? a.vendor : remote && c && c.redirect_host === "claude.ai" ? "claude" : null;
    if (!vendor) return "";
    return remote && vendor === "claude" ? "Claude" : tr(AI_APP[vendor]);
  }
  const AI_COMPANY = { claude: "Anthropic", "claude-code": "Anthropic", codex: "OpenAI", antigravity: "Google", chatgpt: "OpenAI", perplexity: "Perplexity" };
  // The words of the bridges' config check (§1.1 item 1), by what the agent found.
  const AI_CONFIG = { both: "Du har lagt båda DAP-Share-raderna i samma AI. Ta bort en av dem.", two: "Du har två DAP-Share-projekt i samma AI-app. En app kan bara ha ett projekt åt gången." };
  const aiDay = (iso) => projDay(iso);
  const aiWhen = (iso) => { const t = Date.parse(iso); if (isNaN(t)) return ""; const d = new Date(t); return d.toDateString() === new Date().toDateString() ? projTime(iso, null) : projDay(iso) + " " + projTime(iso, null); };
  // The computer's own screen: not a phone, not a screen on the local network.
  const aiOwn = (far) => !far && !state.me.lan && !state.me.device;
  // The one question after dap_whoami (§1.3 item 6): the word, and a second chance to say no.
  function aiAskHtml(c, onHome) {
    return `<div class="meeting"${onHome ? AI_ASK_ID : ""} data-ai-ask="${esc(c.id)}"><div><b>${esc(tr("Be din AI: kör dap_whoami. Sa den {word}?", { word: c.word || "" }))}</b>`
      + `<div class="small">${esc(c.name)} · ${esc(c.vendor_label)}</div><div class="small">${esc(tr("Säger någon åt dig vad du ska svara? Tryck Nej."))}</div></div>`
      + `<div><button data-ai="confirm" data-ai-id="${esc(c.id)}" data-yes="1">${esc(tr("Ja, den sa {word}", { word: c.word || "" }))}</button> <button class="quiet" data-ai="confirm" data-ai-id="${esc(c.id)}" data-yes="0">${esc(tr("Nej"))}</button></div></div>`;
  }
  // The address to paste in the AI: the door's plain one. A code made for one project carries its own
  // address; any other code's address is the plain one too (a /p/<id>/ address only works for a project
  // the door already holds: the owner's first try with it failed, 2026-12-10).
  const aiDoorUrl = (c) => (c && c.project && c.url) || (state.ai && state.ai.door && state.ai.door.url) || (c && c.url) || "";
  // The AI door's code (§1.3): the code, where to type it, the address to paste, and Avbryt.
  function aiCodeHtml(c) {
    return `<div class="meeting" id="aiCodeBox"><div><b class="mono" id="aiCodeText">${esc(c.code)}</b>`
      + `<div class="small">${esc(tr("Skriv koden i din AI:s flik. Den gäller till {time}, två försök.", { time: projTime(c.expires_at, null) }))}</div>`
      + `<div class="small"><b>${esc(tr("Bara om du själv just lade till DAP-Share i din egen AI."))}</b></div>`
      + `<div class="small">${esc(tr("Görs vid datorn: ha den framför dig."))}</div>`
      + `<div class="small">${esc(tr("Adress att klistra in i din AI"))}</div><pre class="qr" id="aiDoorUrl">${esc(aiDoorUrl(c))}</pre></div>`
      + `<div><button data-ai="copy_url">${esc(tr("Kopiera adressen"))}</button> <button class="quiet" data-ai="code_cancel">${esc(tr("Avbryt"))}</button></div></div>`;
  }
  // The connect question (§1.3 step 4): white, first, on the computer's own screen only. The AI's label
  // comes from the door only on an exact client match; otherwise "okänd AI-tjänst" and the redirect host.
  // #aiAsk in #homeNotice (docs/AGENTS.md §7.1): the connect question, then the dap_whoami one; one at a time.
  const AI_ASK_ID = ' id="aiAsk"';
  function aiConnectHtml(a) {
    // §1.2: the label only from an exact client_id match, else "okänd AI-tjänst" and the exact redirect host
    const where = [a.redirect_host || "", a.local ? tr("ett program på en dator") : ""].filter((x) => x).join(", ");
    // As §1.3's own example: "Claude (claude.ai)"; the host is always the one the door saw.
    const who = (a.vendor ? a.ai : tr("okänd AI-tjänst")) + (where ? " (" + where + ")" : "");
    return `<div class="meeting"${AI_ASK_ID} data-ai-connect="${esc(a.id)}"><div><b>${esc(tr("Koppla en AI till DAP-Share? {ai} · {digits}. Har någon bett dig om det här? Tryck Nej.", { ai: who, digits: String(a.digits).split("").join(" ") }))}</b>`
      + `<label class="fld"><span class="small">${esc(tr("Namn"))}</span><input id="aiConnectName" maxlength="40" value="${esc(a.name || "")}"></label></div>`
      + `<div><button data-ai="answer" data-ai-id="${esc(a.id)}" data-yes="1">${esc(tr("Ja, koppla"))}</button> <button class="quiet" data-ai="answer" data-ai-id="${esc(a.id)}" data-yes="0">${esc(tr("Nej"))}</button></div></div>`;
  }
  const aiConnecting = (far) => (aiOwn(far) && state.ai && state.ai.door && state.ai.door.ask) || null;
  // A connection the door ended because an old key was used (§1.3): said on home until read.
  const aiNotice = () => (state.ai && state.ai.notices && state.ai.notices[0]) || null;
  function aiNoticeHtml(n) {
    return `<div class="meeting" id="aiNotice"><div><b>${esc(tr("{ai} kopplades bort: en gammal nyckel användes. Koppla igen bara om du själv vill, vid datorn.", { ai: n.ai || "" }))}</b></div>`
      + `<div><button data-ai="seen" data-ai-id="${esc(n.id)}">${esc(tr("OK"))}</button></div></div>`;
  }
  // The connection that waits for the owner's answer on this screen: asked dap_whoami, not confirmed.
  const aiAsking = (far) => (aiOwn(far) ? aiConns().filter((c) => !c.confirmed && c.heard && c.word)[0] : null);
  function aiConfigHtml() {
    const cf = state.ai && state.ai.config;
    if (!cf || !cf.refused || !AI_CONFIG[cf.refused]) return "";
    return `<div class="paused" id="aiConfigText"><span>${esc(tr(AI_CONFIG[cf.refused]))}${(cf.files || []).length ? `<span class="small mono"> ${(cf.files || []).map((f) => esc(f)).join(", ")}</span>` : ""}</span></div>`;
  }
  const aiUnknownVendor = (v) => !v || v === "other";
  function aiRowHtml(c, own, canRemove) {
    const id = esc(c.id);
    // A connection through the AI door (§1.2): its label only from an exact client match, else "okänd AI-tjänst"
    // and the exact host the door saw; never a name the AI service chose.
    // (display only: a connection is never found by its vendor; aiUnknownVendor reads the label's kind)
    const label = c.door === "remote" && aiUnknownVendor(c.vendor) && c.redirect_host ? tr("okänd AI-tjänst") + " (" + c.redirect_host + ")" : c.vendor_label;
    const facts = [label, c.door === "remote" ? tr("via AI-dörren") : null, tr("tillagd {date}", { date: aiDay(c.added_at) }),
      c.last_call_at ? tr("senast {when}", { when: aiWhen(c.last_call_at) }) : tr("inget anrop än"),
      tr("{n} anrop", { n: c.calls || 0 })];
    if ((c.projects || []).length) facts.push(tr("{n} projekt", { n: c.projects.length }));
    const shown = facts.filter((x) => x);
    let state2 = "";
    if (!c.confirmed) state2 = c.heard && own && c.word ? aiAskHtml(c, false) : `<div class="small">${esc(tr("Inte bekräftad än. Be din AI: kör dap_whoami."))}${c.expires_at ? " " + esc(tr("Tas bort {time} om den inte bekräftas.", { time: projTime(c.expires_at, null) })) : ""}</div>`;
    else if (!(c.projects || []).length) state2 = `<div class="small">${esc(tr("Den här AI:n har inget projekt än. Välj den när du startar ett."))}</div>`;
    let btns = "";
    if (own) btns += `<button class="quiet tiny" data-ai="rename_open" data-ai-id="${id}">${esc(tr("Byt namn"))}</button> `;
    if (canRemove) btns += `<button class="danger tiny" data-ai="remove_ask" data-ai-id="${id}">${esc(tr("Ta bort"))}</button>`;
    let more = "";
    if (aiRenameOpen === c.id && own) more = `<div class="levelAsk"><span><input id="aiRenameIn" maxlength="40" value="${esc(c.name)}"></span><span><button data-ai="rename" data-ai-id="${id}">${esc(tr("Spara"))}</button> <button class="quiet" data-ai="rename_close">${esc(tr("Avbryt"))}</button></span></div>`;
    if (aiRemoveAsk === c.id && canRemove) more = `<div class="levelAsk" id="aiRemoveQ"><span>${esc(tr("Ta bort {ai}? Den når inga projekt mer.", { ai: c.name }))}</span><span><button class="danger" data-ai="remove" data-ai-id="${id}">${esc(tr("Ja, ta bort"))}</button> <button class="quiet" data-ai="remove_no">${esc(tr("Nej"))}</button></span></div>`;
    return `<div class="aiRow" data-ai-row="${id}"><div class="srow"><span><b>${esc(c.name)}</b><span class="small why">${shown.map((x) => esc(x)).join(" · ")}</span></span><span class="sset">${btns}</span></div>${state2}${more}</div>`;
  }
  function renderAi(far) {
    const st = state.ai;
    const adv = state.advisor;
    const own = aiOwn(far);
    const canRemove = !state.me.device && !state.me.owner_page;
    const conns = aiConns();
    const helpRow = !!(adv && adv.connect && !adv.off && !far);
    $("rowConnect").hidden = !(helpRow || (st && canRemove && (own || conns.length)));
    $("connectVal").textContent = st && conns.length ? tr(conns.length === 1 ? "{n} kopplad" : "{n} kopplade", { n: conns.length }) : "";
    // *Hjälp för min AI* (§1.6, §7.1): the advisor's two lines, and how each AI company adds the door's address.
    const doorHelp = !!(st && st.door && !state.me.device);
    $("rowAiHelp").hidden = !(helpRow || doorHelp);
    $("aiAdvisorCard").hidden = !helpRow;
    $("aiDoorHelp").hidden = !doorHelp;
    if (doorHelp) {
      const url = String(st.door.url || "");
      $("aiHelpUrl").textContent = url;
      $("aiHelpClaudeCode").textContent = "claude mcp add --scope user --transport http dap-share-cloud " + url;
      $("aiHelpCodex").textContent = "[mcp_servers.dap-share-cloud]\nurl = " + JSON.stringify(url) + "\n";
      $("aiHelpCodexLogin").textContent = "codex mcp login dap-share-cloud";
      $("aiHelpDown").hidden = !!st.door.available;
    }
    $("aiPanel").hidden = !st;
    renderWake();
    if (!st) { if (view === "ailocal" || (view === "aihelp" && !helpRow)) go("connect"); return; }
    $("aiAtComputer").hidden = !own;
    setHtml($("aiConfigLine"), aiConfigHtml());
    $("aiListHead").hidden = !conns.length && !own;
    setHtml($("aiList"), conns.length ? conns.map((c) => aiRowHtml(c, own, canRemove)).join("") : own ? `<div class="empty">${esc(tr("Ingen AI kopplad än."))}</div>` : "");
    $("aiAddRow").hidden = !own || conns.length >= (st.max || 6);
    $("homeAiMore").hidden = !own || !aiConfirmed().length || conns.length >= (st.max || 6); // the steps of §2.7, for one more
    // The AI door (§1.3): only the computer's own screen shows or makes a code.
    const door = st.door;
    $("aiDoor").hidden = !own || !door;
    if (own && door) {
      $("aiCodeBtn").hidden = !door.available || !!(door.code && !door.code.project) || conns.length >= (st.max || 6);
      setHtml($("aiCode"), door.code && !door.code.project ? aiCodeHtml(door.code)
        : door.available ? "" : `<div class="small">${esc(tr("AI-dörren nås inte just nu. Koden kan visas när datorn når reläet igen."))}</div>`);
    }
    // Away from the computer the door's code is never shown (§7.3): a phone is told where it is made, and a
    // phone whose computer is off is told what an AI gets meanwhile (§1.5: the door answers OFF).
    const farLine = state.me.device ? tr("Datorn är av. Projektet väntar tills den är på igen.") : !own && door ? tr("Nya AI:er kopplas bara på datorn, med Visa en kod.") : "";
    $("aiDoorFar").hidden = !farLine;
    $("aiDoorFar").textContent = farLine;
    if (view === "ailocal" && !own) go("connect");
    $("aiLocalForm").hidden = !!aiFresh;
    $("aiLine").hidden = !aiFresh;
  }
  // The line made once (§1.3, §1.1 item 3): the claude_desktop_config.json entry, or the Codex section.
  function aiLineHtml(r) {
    const vendor = r.connection ? r.connection.vendor : "other";
    const codex = vendor === "codex", code = vendor === "claude-code", anti = vendor === "antigravity";
    // Antigravity takes the whole JSON or the inside of "mcpServers", as Claude Desktop does. Claude Code takes a command; Claude Desktop the inside of "mcpServers"; Codex its TOML (§1.1 item 3).
    const text = codex ? r.toml : code ? (r.cli || r.json) : (r.entry || r.json);
    const how = codex ? "Klistra in i ~/.codex/config.toml och starta om Codex."
      : code ? "Kör raden i Terminal och starta om Claude Code."
      : anti ? "Klistra in i Antigravity: MCP Servers → View raw config, inuti \"mcpServers\". Finns inget \"mcpServers\" i filen: använd den första under Visa båda formerna, hela, i stället. Spara och tryck Refresh."
      : "Klistra in i Claude Desktop: Settings → Developer → Edit Config, inuti \"mcpServers\". Finns inget \"mcpServers\" i filen: använd den första under Visa båda formerna, hela, i stället. Spara och starta om Claude.";
    return `<div class="paused"><span>${esc(tr("Raden visas bara nu. Den är nyckeln för den här AI:n."))}</span></div>`
      + `<p class="small">${esc(tr(how))}</p>`
      + (r.replace ? `<p class="small" id="aiReplace"><b>${esc(tr("Den här AI:n har redan en dap-share-projects-rad: ersätt den gamla raden med den här, lägg inte till en till."))}</b></p>` : "")
      + `<pre class="qr" id="aiLineText">${esc(text || "")}</pre>`
      + `<div class="projBtns"><button id="aiCopyBtn" data-ai="copy">${esc(tr("Kopiera raden"))}</button> <button class="quiet" data-ai="line_done">${esc(tr("Klar"))}</button></div>`
      + (codex || code || anti ? "" : `<p class="small" id="aiAllow">${esc(tr("Claude kan fråga innan den skriver. Välj Tillåt alltid för DAP-Share om du vill slippa."))}</p>`)
      + `<p class="small">${esc(tr("Be sedan din AI: kör dap_whoami. Svara här på datorn när den har gjort det."))}</p>`
      + `<details class="opts"><summary>${esc(tr("Visa båda formerna"))}</summary><pre class="qr">${esc(r.json || "")}</pre><pre class="qr">${esc(r.toml || "")}</pre></details>`;
  }
  async function aiPress(b, d) {
    const id = d.aiId;
    const say = (r) => { if (r && r.error) { toast(tr("Gick inte: ") + trServer(r.error)); return false; } return true; };
    const press = async (name, body) => { let r = null; try { r = await post(name, body); } catch (e) { r = { error: tr("datorn svarar inte") }; } return say(r) ? r || {} : null; };
    switch (d.ai) {
      case "confirm": await press("ai/confirm", { id, yes: d.yes === "1" }); break;
      case "rename_open": aiRenameOpen = id; aiRemoveAsk = null; return refresh(true);
      case "rename_close": aiRenameOpen = null; return refresh(true);
      case "rename": {
        const name = ($("aiRenameIn") ? $("aiRenameIn").value : "").trim();
        if (!name) return toast(tr("ge AI:n ett namn"));
        if (await press("ai/rename", { id, name })) aiRenameOpen = null;
        break;
      }
      case "remove_ask": aiRemoveAsk = id; aiRenameOpen = null; return refresh(true);
      case "remove_no": aiRemoveAsk = null; return refresh(true);
      case "remove": aiRemoveAsk = null; await press("ai/remove", { id }); break;
      case "make": {
        const name = ($("aiNameIn").value || "").trim();
        const r = await press("ai/connect_local", { name, vendor: $("aiVendorIn").value });
        if (!r || !r.line) break;
        aiFresh = r;
        setHtml($("aiLine"), aiLineHtml(r));
        $("aiNameIn").value = "";
        break;
      }
      case "copy": if (aiFresh) { const ok = await copyText($("aiLineText").textContent); toast(tr(ok ? "Kopierat." : "Markera raderna och kopiera dem själv")); } return;
      case "line_done": aiFresh = null; setHtml($("aiLine"), ""); return go("connect");
      case "code": await press("ai/code", d.projId ? { project: d.projId } : {}); break;
      case "code_cancel": await press("ai/cancel", {}); break;
      case "copy_help": { const ok = await copyText($("aiHelpUrl").textContent); toast(tr(ok ? "Kopierat." : "Markera raderna och kopiera dem själv")); return; }
      case "copy_url": { const el = b.closest(".meeting") && b.closest(".meeting").querySelector("pre"); const ok = el ? await copyText(el.textContent) : false; toast(tr(ok ? "Kopierat." : "Markera raderna och kopiera dem själv")); return; }
      case "answer": await press("ai/answer", { id, yes: d.yes === "1", name: ($("aiConnectName") ? $("aiConnectName").value : "").trim() }); break;
      case "seen": await press("ai/seen", { id }); break;
      default: return;
    }
    return refresh();
  }
  // ---- Home's two tiles and the feed (docs/SCREEN.md §2.6) ----
  // The brand logos already on the help page (Simple Icons), reused by the flows: never a generic symbol.
  const brandSvg = (id) => { const el = document.querySelector("#" + id + " svg.brand"); return el ? el.outerHTML : ""; };
  let feedFilter = "";          // the project whose chip is on in the feed ("" = all); kept in the browser (§2.14)
  try { feedFilter = String(localStorage.getItem("beta-dap_feed_open") || ""); } catch (e) { feedFilter = ""; }
  function renderStart(far) {
    const hasAi = !!state.ai, hasProj = Array.isArray(state.projects) && !state.me.lan && !state.me.device;
    $("homeStart").hidden = !hasAi && !hasProj;
    const own = hasAi && aiOwn(far);
    const ok = aiConfirmed();
    let ai = "";
    if (hasAi) {
      ai = `<h3>${esc(tr("Koppla en AI"))}</h3>`;
      if (ok.length) {
        const c = ok[0];
        ai = `<p><span class="on">●</span> ${esc(tr("{ai} är kopplad", { ai: c.name }))}${ok.length > 1 ? " " + esc(tr("och {n} till", { n: ok.length - 1 })) : ""}</p>`
          + `<div class="tileBtns" style="margin-top:0"><button class="quiet tiny" data-go="connect">${esc(tr("Hantera"))}</button></div>`;
      } else {
        ai += `<p>${esc(tr("Låt din egen AI, Claude eller Codex, arbeta i projekten med dina vänners AI. Sex korta steg vid datorn."))}</p>`
          + `<div class="tileBtns">${own ? `<button id="homeAiStart" data-af="start">${esc(tr("Börja"))}</button>` : `<span class="small">${esc(tr("Görs vid datorn: ha den framför dig."))}</span>`}</div>`;
      }
    }
    setHtml($("homeAi"), ai);
    $("homeAi").classList.toggle("line", !!(hasAi && ok.length));
    $("homeAi").hidden = !hasAi;
    const friends = state.contacts.filter((c) => c.lane === "friend" && !c.blocked);
    setHtml($("homeProject"), hasProj ? `<h3>${esc(tr("Nytt projekt"))}</h3><p>${esc(tr("En idé, en vän, en deadline. Era AI:er arbetar tillsammans i en egen mapp tills deadline."))}</p>`
      + `<div class="tileBtns"><button id="homeProjStart" data-np="start">${esc(tr("Börja"))}</button>${(state.projects || []).length ? `<button class="quiet" data-go="projects">${esc(tr("Alla projekt"))}</button>` : ""}</div>` : "");
    $("homeProject").hidden = !hasProj;
    // A new owner: three steps, each ticked when done (no project yet).
    const first = hasProj && !(state.projects || []).length;
    $("homeFirst").hidden = !first;
    if (first) {
      const done = (x) => (x ? `<span class="on">✓</span>` : "○");
      setHtml($("homeFirst"), `<div class="tile"><h3>${esc(tr("Så kommer du igång"))}</h3>`
        + `<p>${done(ok.length)} ${esc(tr("Koppla din AI"))}</p><p>${done(friends.length)} ${esc(tr("Lägg till en vän"))}${friends.length ? "" : ` <button class="quiet tiny" data-go="meet">${esc(tr("Lägg till vän"))}</button>`}</p>`
        + `<p>○ ${esc(tr("Starta ett projekt tillsammans"))}</p></div>`);
    }
    renderFeed(first);
    wsRender();
  }
  // One line of the feed for one event of a project row's `feed` (dap_projects._feed).
  function feedLine(p, e) {
    const name = p.friend_name;
    const mine = e.who === "me";
    const whoAi = mine ? tr("Din AI") : tr("{name}s AI", { name });
    const n = e.n || 1;
    let what = "", detail = "";
    if (e.kind === "round") what = mine ? tr("Du skickade projektet (runda {n})", { n: e.n }) : e.n === 1 ? tr("Nytt projekt från {name}", { name }) : tr("{name} skickade projektet tillbaka (runda {n})", { name, n: e.n });
    else if (e.kind === "start") what = tr("Du och {name} startade samarbetet", { name });
    else if (e.kind === "note") what = tr("{who} skrev en anteckning", { who: whoAi });
    else if (e.kind === "report") what = tr("{who} skrev sin rapport", { who: whoAi });
    else if (e.kind === "brief") what = mine ? tr("Uppdraget ändrades") : tr("{name} ändrade uppdraget", { name });
    else if (e.kind === "file") {
      what = e.ai ? tr(n === 1 ? "{who} skrev {n} fil" : "{who} skrev {n} filer", { who: whoAi, n }) : mine ? tr(n === 1 ? "Du lade till {n} fil" : "Du lade till {n} filer", { n }) : tr(n === 1 ? "{name} lade till {n} fil" : "{name} lade till {n} filer", { name, n });
      detail = (e.paths || []).map((x) => x.replace(/^(files|results)\//, "")).join(", ") + (n > (e.paths || []).length ? " …" : "");
    }
    else if (e.kind === "paused") what = tr(e.who === "friend" ? "{name} pausade projektet" : "Du pausade projektet", { name });
    else if (e.kind === "stopped") what = tr(e.who === "friend" ? "{name} stoppade projektet" : "Du stoppade projektet", { name });
    else if (e.kind === "ended") what = tr("Projektet nådde sin deadline");
    else if (e.kind === "done") what = tr("Agenterna är klara");
    else if (e.kind === "declined") what = tr("Projektet blev inte av");
    else if (e.kind === "pr") {
      const PRW = { opened: "Pull request #{pr} öppnad", updated: n === 1 ? "Pull request #{pr} uppdaterad: {n} fil" : "Pull request #{pr} uppdaterad: {n} filer", merged: "Pull request #{pr} sammanslagen", closed: "Pull request #{pr} stängd" };
      if (!PRW[e.what]) return null;
      what = tr(PRW[e.what], { pr: e.pr, n });
    }
    else return null;
    const av = e.kind === "start" || e.kind === "ended" || e.kind === "done" ? "★" : mine ? tr("Du") : (name || "?").slice(0, 1).toUpperCase();
    return { at: e.at, pid: p.id, html: `<div class="fItem" role="button" tabindex="0" data-feed-proj="${esc(p.id)}" data-feed-kind="${esc(e.kind)}"><span class="av${mine && e.kind !== "pr" ? " me" : ""}">${e.kind === "pr" ? GH_LOGO : esc(av)}</span><div class="fBody"><div class="fWhat">${esc(what)}<span class="projChip">${esc(p.name || "")}</span></div>${detail ? `<div class="fDetail">${esc(detail)}</div>` : ""}</div><span class="fWhen">${esc(aiWhen(e.at))}</span></div>` };
  }
  // What is coming: a report due within a report time, a deadline within a day (started projects).
  function feedSoon(p) {
    const out = [];
    if (p.state !== "started") return out;
    const now = Date.now();
    const dl = Date.parse(p.my_deadline || p.deadline);
    if (!isNaN(dl) && dl > now && dl - now < 86400000) out.push({ at: new Date(dl).toISOString(), pid: p.id, soon: true, html: `<div class="fItem" role="button" tabindex="0" data-feed-proj="${esc(p.id)}" data-feed-kind="deadline"><span class="av soon">!</span><div class="fBody"><div class="fWhat">${esc(tr("Deadline {when}", { when: aiWhen(new Date(dl).toISOString()) }))}<span class="projChip">${esc(p.name || "")}</span></div></div><button class="quiet tiny" data-proj="go" data-proj-id="${esc(p.id)}">${esc(tr("Ändra deadline"))}</button></div>` });
    const every = Number(p.report_every), from = Date.parse(p.started_at);
    if (every > 0 && !isNaN(from)) {
      const step = every * 3600000;
      const next = from + Math.ceil((now - from) / step) * step;
      if (next > now && (isNaN(dl) || next <= dl)) out.push({ at: new Date(next).toISOString(), pid: p.id, soon: true, html: `<div class="fItem" role="button" tabindex="0" data-feed-proj="${esc(p.id)}" data-feed-kind="due"><span class="av soon">◷</span><div class="fBody"><div class="fWhat">${esc(tr("Rapport väntas {when}", { when: aiWhen(new Date(next).toISOString()) }))}<span class="projChip">${esc(p.name || "")}</span></div></div></div>` });
    }
    return out;
  }
  // ---- The workspace (docs/SCREEN.md §2.13): the projects beside the feed, and the chosen project as a
  // conversation, oldest on top. Notes and reports are bubbles with who wrote them, a result an AI
  // presented is a card with the page in a frame of DAP-Share's own viewer (no script, no network),
  // every file can be downloaded or dragged out, and the box at the bottom takes the owner's own
  // words and dropped files. ----
  let talkSeen = {};            // per project: the time of the newest entry the owner has seen
  try { talkSeen = JSON.parse(localStorage.getItem("beta-dap_talk_seen") || "{}") || {}; } catch (e) { talkSeen = {}; }
  const talkUrls = {};          // viewer addresses, each good for five minutes: asked again after four
  let talkAt = "";              // what the conversation showed last, to follow its end
  const talkNew = (p) => {
    const t = (p.talk || []).filter((e) => !(e.who === "me" && e.by === "owner"));
    if (!t.length) return 0;
    if (talkSeen[p.id] === undefined) { talkSeen[p.id] = t[0].at; return 0; }
    return t.filter((e) => e.at > talkSeen[p.id]).length;
  };
  const talkWho = (p, e) => (e.by === "owner" ? (e.who === "me" ? tr("Du") : p.friend_name) : e.who === "me" ? tr("Din AI") : tr("{name}s AI", { name: p.friend_name }));
  const talkChip = (p, path) => {
    const name = path.replace(/^.*\//, ""), beside = projCan(p, "projects/show");
    return projCan(p, "projects/download")
      ? `<button class="fChip" draggable="true" data-talk="download" data-talk-file="${esc(path)}" data-proj-id="${esc(p.id)}" title="${esc(beside ? tr("Tryck för att öppna bredvid, eller dra filen till skrivbordet.") : tr("Dra filen till skrivbordet, eller tryck för att ladda ner."))}">${esc(name)}</button>`
      : `<span class="fChip">${esc(name)}</span>`;
  };
  function talkEntry(p, e, frame) {
    const cls = "tMsg " + (e.who === "me" ? "me" : "friend") + (e.by === "owner" ? " owner" : "");
    const who = `<div class="tWho">${esc(talkWho(p, e))}${e.kind === "report" ? " · " + esc(tr("rapport")) : e.kind === "present" ? " · " + esc(tr("klart arbete")) : ""} · ${esc(aiWhen(e.at))}</div>`;
    if (e.kind !== "present") return `<div class="${cls}${e.kind === "report" ? " report" : ""}" data-talk-kind="${esc(e.kind)}">${who}<div class="tText">${esc(e.text || "")}${e.cut ? " …" : ""}</div></div>`;
    const id = esc(p.id), path = esc(e.path);
    let shown = "";
    if (e.view === "html") shown = frame ? `<iframe class="tFrame" sandbox="" referrerpolicy="no-referrer" title="${esc(e.title || "")}" data-talk-frame="${path}" data-talk-sha="${esc(e.sha256 || "")}" data-proj-id="${id}"></iframe>` : "";
    else if (e.view === "text" && e.excerpt) shown = `<pre class="tExcerpt">${esc(e.excerpt)}</pre>`;
    const big = e.view === "html" && projCan(p, "projects/view") ? `<button class="quiet tiny" data-proj="view" data-proj-id="${id}" data-path="${path}">${esc(tr("Öppna stort"))}</button>` : "";
    const dl = projCan(p, "projects/download") ? `<button class="quiet tiny" data-talk="download" data-path="${path}" data-proj-id="${id}">${esc(tr("Ladda ner"))}</button>` : "";
    const beside = projCan(p, "projects/show") ? `<button class="quiet tiny" data-ws="open" data-proj-id="${id}" data-path="${path}">${esc(tr("Öppna bredvid"))}</button>` : "";
    const away = e.view === "html" && !projCan(p, "projects/view") ? `<span class="small">${esc(tr("Öppnas på datorn."))}</span>` : "";
    return `<div class="${cls} tWork" data-talk-kind="present">${who}<div class="tCard"><div class="tTitle">${esc(e.title || "")}</div>${e.text ? `<div class="tSay">${esc(e.text)}</div>` : ""}${shown}`
      + `<div class="tFile">${talkChip(p, e.path)}<span class="small">${esc(kb(e.size || 0))}</span>${beside}${dl}${big}${away}</div></div></div>`;
  }
  function talkHtml(p) {
    const id = esc(p.id);
    const side = `<button class="chatSideBtn" data-chat-side="1" aria-label="${esc(tr("Projekten"))}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h10"/></svg></button>`;
    const life = p.state === "started" && projCan(p, "projects/pause") ? `<button class="quiet tiny" data-proj="pause" data-proj-id="${id}">${esc(tr("Pausa"))}</button>`
      : p.state === "paused" && projCan(p, "projects/resume") ? `<button class="quiet tiny" data-proj="resume" data-proj-id="${id}">${esc(tr("Fortsätt"))}</button>` : "";
    const head = `<div class="talkHead">${side}<div><b>${esc(p.name || "")}</b>${working(p)}<div class="fDetail">${esc(projStateWord(p) + " · " + tr("slut {date}", { date: projDay(p.deadline) }) + (waitAi(p) ? " · " + waitAi(p) : ""))}</div></div>`
      + `<div class="talkBtns">${life}<button class="quiet tiny" data-proj="go" data-proj-id="${id}">${esc(tr("Öppna projektet"))}</button>${p.folder && projCan(p, "projects/folder") ? `<button class="quiet tiny" data-proj="folder" data-proj-id="${id}" title="${esc(tr("Öppnar projektets mapp med filerna i Finder."))}">${esc(tr("Projektets filer"))}</button>` : ""}</div></div>`;
    let items = [];
    // the newest four pages are shown in place; older ones open large
    let frames = projCan(p, "projects/view") ? 4 : 0;
    (p.talk || []).forEach((e) => { const frame = e.kind === "present" && e.view === "html" && frames > 0; if (frame) frames -= 1; items.push({ at: e.at, html: talkEntry(p, e, frame) }); });
    (p.feed || []).forEach((e) => {
      if (e.kind === "note" || e.kind === "report") return;
      const l = feedLine(p, e);
      if (!l) return;
      if (e.kind === "file" && projCan(p, "projects/download")) l.html = l.html.replace(/<div class="fDetail">[\s\S]*?<\/div>/, `<div class="fChips">${(e.paths || []).map((x) => talkChip(p, x)).join("")}</div>`);
      items.push(l);
    });
    items.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
    items = items.concat(feedSoon(p));
    const asks = projectAsks().filter((a) => a.p.id === p.id).map((a) => projAskHtml(a, true)).join("");
    return head + (asks ? `<div class="needCard" id="needCard"><b>${esc(tr("Behöver dig"))}</b>${asks}</div>` : "") + `<div class="talkFlow" id="talkFlow">${items.map((x) => x.html).join("") || `<div class="empty">${esc(tr("Inget sagt än. Agenterna skriver här när de arbetar."))}</div>`}</div>`;
  }
  const talkUrlOk = (u, kind) => typeof u === "string" && new RegExp("^http://127\\.0\\.0\\.1:\\d+/" + kind + "/[A-Za-z0-9_-]+$").test(u);
  // An address at the viewer for a page (view) or a file to save (download), asked once and kept four minutes.
  function talkUrl(id, path, kind, sha) {
    const key = kind + "|" + id + "|" + path + "|" + (sha || "");
    const had = talkUrls[key];
    if (had && Date.now() - had.at < 240000) return had.wait || Promise.resolve(had.url);
    const wait = api("POST", kind === "v" ? "projects/view" : "projects/download", { id, path }).then((r) => {
      const url = r && talkUrlOk(r.url, kind) ? r.url : null;
      talkUrls[key] = { at: url ? Date.now() : 0, url, name: r && r.name };
      return url;
    }, () => { delete talkUrls[key]; return null; });
    talkUrls[key] = { at: Date.now(), wait };
    return wait;
  }
  function talkFrames() {
    const frames = document.querySelectorAll("#feedList iframe[data-talk-frame]");
    for (let i = 0; i < frames.length; i++) {
      const f = frames[i];
      if (f.getAttribute("src") || f.dapAsked) continue;
      f.dapAsked = true;
      talkUrl(f.getAttribute("data-proj-id"), f.getAttribute("data-talk-frame"), "v", f.getAttribute("data-talk-sha")).then((url) => { if (url && f.isConnected !== false) f.setAttribute("src", url); });
    }
  }
  async function talkPress(b, d) {
    const p = projById(feedFilter);
    if (d.talk === "download") {
      const path = d.path || d.talkFile;
      if (d.talkFile && wsCanShow(d.projId)) return wsOpen(d.projId, path); // the chip opens the file beside (§2.16); Ladda ner is in the panel
      const url = await talkUrl(d.projId, path, "d");
      if (!url) return toast(tr("Gick inte: ") + trServer("den filen kan inte visas"));
      const a = document.createElement("a");
      a.href = url; a.download = path.replace(/^.*\//, ""); a.rel = "noopener";
      document.body.appendChild(a); a.click(); a.remove();
      return;
    }
    if (!p) return;
    if (d.talk === "send") {
      const box = $("talkText"), text = box ? box.value.trim() : "";
      if (!text) return;
      let r = null;
      try { r = await post("projects/note", { id: p.id, text }); } catch (e) { r = { error: tr("datorn svarar inte") }; }
      if (!r || r.error || r.ok === false) return toast(tr("Gick inte: ") + trServer((r && (r.error || r.reason)) || ""));
      box.value = "";
      talkAt = "";
      if (r.woke) toast(tr("Din AI väcks nu. Den svarar om någon minut."));
      return refresh(true);
    }
    if (d.talk === "pick") { const f = $("talkFile"); if (f) f.click(); }
  }
  // Files dropped on the conversation, or picked in its box: each into the project's files/ (own screen only).
  async function talkDrop(files) {
    const p = projById(feedFilter);
    if (!p || !projCan(p, "projects/drop") || !files || !files.length) return;
    let n = 0;
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      if (f.size > 8 * 1048576) { toast(tr("{name} är för stor: högst 8 MB här. Lägg den i projektets mapp.", { name: f.name })); continue; }
      const b64 = await new Promise((resolve) => { const r = new FileReader(); r.onload = () => resolve(String(r.result).replace(/^[^,]*,/, "")); r.onerror = () => resolve(null); r.readAsDataURL(f); });
      if (b64 === null) { toast(tr("Filen gick inte att läsa")); continue; }
      let r = null;
      try { r = await api("POST", "projects/drop", { id: p.id, name: f.name, base64: b64 }); } catch (e) { r = { error: tr("datorn svarar inte") }; }
      if (!r || r.error || r.ok === false) { toast(tr("Gick inte: ") + trServer((r && (r.error || r.reason)) || "")); continue; }
      n += 1;
    }
    if (n) toast(tr(n === 1 ? "{n} fil tillagd i projektet" : "{n} filer tillagda i projektet", { n }));
    talkAt = "";
    return refresh(true);
  }
  document.addEventListener("dragstart", (e) => {
    const el = e.target && e.target.closest ? e.target.closest("[data-talk-file]") : null;
    if (!el || !e.dataTransfer) return;
    const path = el.getAttribute("data-talk-file"), name = path.replace(/^.*\//, "");
    const had = talkUrls["d|" + el.getAttribute("data-proj-id") + "|" + path + "|"];
    e.dataTransfer.effectAllowed = "copy";
    e.dataTransfer.setData("text/plain", name);
    // Chrome saves the file where it is dropped; elsewhere the press on the chip downloads it
    if (had && had.url && Date.now() - had.at < 240000) e.dataTransfer.setData("DownloadURL", "application/octet-stream:" + name.replace(/:/g, "_") + ":" + had.url);
  });
  // The address is ready before a drag begins: asked when the pointer comes over the chip.
  document.addEventListener("mouseover", (e) => {
    const el = e.target && e.target.closest ? e.target.closest("button[data-talk-file]") : null;
    if (el && !el.dapAsked) { el.dapAsked = true; talkUrl(el.getAttribute("data-proj-id"), el.getAttribute("data-talk-file"), "d"); }
  });
  const talkOver = (e) => {
    const p = projById(feedFilter);
    const types = e.dataTransfer ? Array.prototype.slice.call(e.dataTransfer.types || []) : [];
    return p && projCan(p, "projects/drop") && types.indexOf("Files") !== -1 && e.target && e.target.closest && e.target.closest("#feed .feedMain") ? p : null;
  };
  document.addEventListener("dragover", (e) => { const on = !!talkOver(e); if (on) { e.preventDefault(); e.dataTransfer.dropEffect = "copy"; } const box = $("talkDrop"); if (box) box.classList.toggle("over", on); });
  document.addEventListener("dragleave", (e) => { const box = $("talkDrop"); if (box && !e.relatedTarget) box.classList.remove("over"); });
  document.addEventListener("drop", (e) => { if (!talkOver(e)) return; e.preventDefault(); const box = $("talkDrop"); if (box) box.classList.remove("over"); talkDrop(e.dataTransfer.files); });
  document.addEventListener("change", (e) => { if (e.target && e.target.id === "talkFile") { const files = Array.prototype.slice.call(e.target.files || []); e.target.value = ""; talkDrop(files); } });
  // Enter sends what stands in the box; Shift+Enter is a new line.
  document.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing && e.target && e.target.id === "talkText") { e.preventDefault(); talkPress(null, { talk: "send" }); } });
  // ---- The workspace's eight (docs/SCREEN.md §2.16): files and results in a panel on the right, Settings as a
  // window, both panels' widths the owner's own, a word on when the AI reads a note, search, "Behöver dig" and
  // the start page of a new project. Nothing here reads a project file: the panel is a locked frame of the
  // viewer, as a result in the conversation is. ----
  const WS_SIDE = "beta-dap_side_w", WS_PANEL = "beta-dap_panel_w", WS_OFF = "beta-dap_side_off";
  const WS_KEY = /Mac|iPhone|iPad/.test(navigator.platform || "") ? "⌘K" : "Ctrl K";
  const wsGet = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const wsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  const wsClamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  let sideW = Number(wsGet(WS_SIDE)), panelW = Number(wsGet(WS_PANEL));
  sideW = sideW >= 200 && sideW <= 420 ? sideW : 260;
  panelW = panelW >= 320 && panelW <= 1200 ? panelW : 480;
  // The panel never takes the conversation's last 340 px.
  function wsFit() {
    const side = document.body.classList.contains("sideOff") ? 0 : sideW;
    document.documentElement.style.setProperty("--side-w", sideW + "px");
    document.documentElement.style.setProperty("--panel-w", wsClamp(panelW, 300, Math.max(300, window.innerWidth - side - 340)) + "px");
  }
  if (wsGet(WS_OFF) === "1") document.body.classList.add("sideOff");
  wsFit();
  window.addEventListener("resize", wsFit);
  let grip = null;
  document.addEventListener("pointerdown", (e) => {
    const g = e.target && e.target.getAttribute ? e.target.getAttribute("data-grip") : null;
    if (!g) return;
    e.preventDefault(); grip = g; document.body.classList.add("gripping");
  });
  document.addEventListener("pointermove", (e) => {
    if (!grip) return;
    if (grip === "side") sideW = wsClamp(Math.round(e.clientX), 200, 420); else panelW = wsClamp(Math.round(window.innerWidth - e.clientX), 320, 1200);
    wsFit();
  });
  const gripEnd = () => { if (!grip) return; grip = null; document.body.classList.remove("gripping"); wsSet(WS_SIDE, String(sideW)); wsSet(WS_PANEL, String(panelW)); };
  document.addEventListener("pointerup", gripEnd);
  document.addEventListener("pointercancel", gripEnd);
  // The menu at the bottom left of a wide window: Settings, the look, the language and the rest.
  function wsMenu(on) {
    if (on) {
      setHtml($("userMenu"), `<button class="uRow" data-go="settings">${esc(tr("Inställningar"))}</button>`
        + `<div class="uTheme"><span>${esc(tr("Utseende"))}</span><span class="themeSet"><button class="quiet tiny" data-theme-set="auto">${esc(tr("Auto"))}</button><button class="quiet tiny" data-theme-set="light">${esc(tr("Ljust"))}</button><button class="quiet tiny" data-theme-set="dark">${esc(tr("Mörkt"))}</button></span></div>`
        + `<button class="uRow" data-go="about">${esc(tr("Språk · Om · Integritet"))}</button>`);
      applyTheme();
    }
    document.body.classList.toggle("userMenu", !!on);
  }
  // The line under the box: when the owner's AI reads what is written, and the text that wakes it now.
  function talkReads(p) {
    if (p.state !== "started" || !p.ai) return "";
    const friend = tr("{name}s AI läser det när den arbetar nästa gång.", { name: p.friend_name });
    // docs/SCREEN.md §2.18: once the waking is set, Skicka wakes the owner's AI and the button does it at once.
    if (state.wake && state.wake.set) {
      const bad = state.wake.last_ok === false && state.wake.why ? " " + tr("Senaste väckningen gick inte: ") + trServer(state.wake.why) + "." : "";
      return `<div id="talkReads"><span>◷ ${esc(tr("Din AI väcks när du skickar.") + " " + friend + bad)}</span>`
        + `<button class="quiet tiny" id="talkWake" data-wake="fire" title="${esc(tr("Startar din schemalagda uppgift i Claude nu."))}">${esc(tr("Väck min AI nu"))}</button></div>`;
    }
    if (!(p.ai.next_report_at || p.ai.schedule)) return "";
    const when = p.ai.next_report_at ? tr("Din AI läser det vid nästa körning, omkring {time}.", { time: aiWhen(p.ai.next_report_at) }) : tr("Din AI läser det nästa gång den arbetar.");
    return `<div id="talkReads"><span>◷ ${esc(when + " " + friend)}</span>`
      + (p.ai.schedule ? `<button class="quiet tiny" id="talkWake" data-proj="wake" data-proj-id="${esc(p.id)}" title="${esc(tr("Kopierar texten som väcker din AI. Klistra in den i din AI."))}">${esc(tr("Väck min AI nu"))}</button>` : "") + `</div>`;
  }
  // The card under *Koppla en AI* (§2.18): the form on the computer's own screen; elsewhere only that it is set.
  function renderWake() {
    const w = state.wake, card = $("wakeCard");
    if (!card) return;
    // the address and the key are set on the computer's own screen only; a paired phone may wake once they are
    const own = !state.me.remote && !state.me.device && !state.me.owner_page;
    card.hidden = !w || !(own || w.set);
    if (card.hidden) return;
    $("wakeState").textContent = w.set ? tr("Inställt") : tr("Inte inställt");
    $("wakeForm").hidden = !own || !!w.set;
    $("wakeSet").hidden = !w.set;
    $("wakeRemove").hidden = !own;
    const why = $("wakeWhy");
    why.hidden = !(w.set && w.last_at);
    if (!why.hidden) why.textContent = w.last_ok === false ? tr("Senaste väckningen gick inte: ") + trServer(w.why || "") + "." : tr("Senast väckt {time}.", { time: aiWhen(w.last_at) });
  }
  async function wakePress(b, d) {
    let r = null;
    if (d.wake === "set") {
      const url = $("wakeUrl").value.trim(), token = $("wakeToken").value.trim();
      if (!url || !token) return toast(tr("Klistra in både adressen och nyckeln."));
      try { r = await post("wake/set", { url, token }); } catch (e) { r = { error: tr("datorn svarar inte") }; }
      if (!r || r.error || r.ok === false) return toast(tr("Gick inte: ") + trServer((r && (r.error || r.reason)) || ""));
      $("wakeUrl").value = ""; $("wakeToken").value = "";
      toast(tr("Sparat. Tryck Väck min AI nu för att prova."));
      return refresh(true);
    }
    if (d.wake === "remove") {
      try { r = await post("wake/remove", {}); } catch (e) { r = null; }
      if (!r || r.error || r.ok === false) return toast(tr("Gick inte: ") + trServer((r && (r.error || r.reason)) || tr("datorn svarar inte")));
      return refresh(true);
    }
    if (d.wake === "fire") {
      b.disabled = true;
      try { r = await post("wake/fire", {}); } catch (e) { r = { error: tr("datorn svarar inte") }; }
      b.disabled = false;
      if (!r || r.error || r.ok === false) toast(tr("Gick inte: ") + trServer((r && (r.error || r.reason)) || ""));
      else if (r.woke) toast(tr("Din AI är väckt. Den svarar om någon minut."));
      else toast(tr("Din AI väcktes nyss. Vänta {n} sekunder.", { n: r.wait || 60 }));
      return refresh(true);
    }
  }
  // The right-hand panel: each opened file a tab, shown by the computer's viewer in a frame without script or network.
  let panelTabs = [], panelOn = -1;   // { id, path, kind, url, at, wait }
  const wsCanShow = (id) => projCan(projById(id), "projects/show");
  function wsOpen(id, path) {
    let i = -1;
    panelTabs.forEach((t, n) => { if (t.id === id && t.path === path) i = n; });
    if (i < 0) { if (panelTabs.length >= 8) panelTabs.shift(); panelTabs.push({ id, path }); i = panelTabs.length - 1; }
    panelOn = i;
    wsPanel();
  }
  function wsPanel() {
    const t = panelTabs[panelOn];
    document.body.classList.toggle("panel", !!t);
    if (!t) { setHtml($("panelTabs"), ""); setHtml($("panelBar"), ""); setHtml($("panelBody"), ""); return; }
    wsFit();
    if (t.url && Date.now() - t.at > 240000 && !t.shown) t.url = null; // the viewer's address is good for five minutes
    const base = (x) => x.replace(/^.*\//, "");
    setHtml($("panelTabs"), panelTabs.map((x, n) => `<span class="pTab${n === panelOn ? " on" : ""}"><button data-ws="tab" data-n="${n}" title="${esc(x.path)}">${esc(base(x.path))}</button><button class="pX" data-ws="tabX" data-n="${n}" aria-label="${esc(tr("Stäng"))}">✕</button></span>`).join(""));
    const p = projById(t.id), id = esc(t.id), path = esc(t.path);
    const by = p ? (p.talk || []).filter((e) => e.path === t.path)[0] : null;
    const kind = t.kind === "html" ? tr("Sida") : t.kind === "image" ? tr("Bild") : t.kind === "text" ? tr("Text") : "";
    const word = [kind, by ? tr("av {who}", { who: talkWho(p, by) }) : "", t.url ? tr("visas i en låst ram") : ""].filter((x) => x).join(" · ");
    setHtml($("panelBar"), `<span class="small" id="panelWord">${esc(word || t.path)}</span>`
      + (projCan(p, "projects/download") ? `<button class="quiet tiny" id="panelDl" data-talk="download" data-path="${path}" data-proj-id="${id}">${esc(tr("Ladda ner"))}</button>` : "")
      + (p && p.folder && projCan(p, "projects/folder") ? `<button class="quiet tiny" data-proj="folder" data-proj-id="${id}" title="${esc(tr("Öppnar projektets mapp med filerna i Finder."))}">${esc(tr("Projektets filer"))}</button>` : "")
      + `<button class="quiet tiny" id="panelClose" data-ws="panelClose" aria-label="${esc(tr("Stäng"))}">✕</button>`);
    if (!t.url && t.kind !== "none" && !t.wait) {
      t.wait = true;
      api("POST", "projects/show", { id: t.id, path: t.path }).then((r) => {
        t.wait = false;
        if (r && r.ok && r.kind !== "none" && talkUrlOk(r.url, "v")) { t.kind = r.kind; t.url = r.url; t.at = Date.now(); t.shown = false; }
        else { t.kind = "none"; t.why = r && r.ok ? "" : trServer((r && (r.error || r.reason)) || ""); }
        wsPanel();
      }, () => { t.wait = false; t.kind = "none"; t.why = tr("datorn svarar inte"); wsPanel(); });
    }
    if (t.url) { t.shown = true; panelTabs.forEach((x) => { if (x !== t) x.shown = false; }); }
    setHtml($("panelBody"), t.url ? `<iframe sandbox="" referrerpolicy="no-referrer" id="panelFrame" title="${esc(base(t.path))}" src="${esc(t.url)}"></iframe>`
      : `<div class="empty" id="panelNone">${esc(t.kind === "none" ? (t.why ? tr("Gick inte: ") + t.why : tr("Den här filen kan inte visas här. Ladda ner den för att öppna den.")) : tr("Hämtar…"))}</div>`);
  }
  // Search (⌘K) and "Behöver dig": one window over the page.
  let wsMode = "";
  function wsOver(mode) {
    wsMode = mode || "";
    document.body.classList.toggle("wsOver", !!wsMode);
    document.body.classList.remove("userMenu", "chatSide");
    if (wsMode === "search") {
      setHtml($("wsBox"), `<input id="wsFind" type="search" autocomplete="off" spellcheck="false" placeholder="${esc(tr("Sök projekt, vänner och filer…"))}" aria-label="${esc(tr("Sök"))}"><div id="wsFound"></div>`);
      const f = $("wsFind"); f.value = ""; wsHits(""); f.focus();
    } else if (wsMode === "needs") wsNeeds();
    else setHtml($("wsBox"), "");
  }
  function wsHits(q) {
    const want = String(q || "").trim().toLowerCase(), hits = [];
    const has = (x) => String(x || "").toLowerCase().indexOf(want) !== -1;
    projects().forEach((p) => { if (has(p.name)) hits.push({ kind: tr("Projekt"), hit: "project", id: p.id, name: p.name || "", sub: tr("med {name}", { name: p.friend_name }) + " · " + projStateWord(p) }); });
    ((state && state.contacts) || []).forEach((c) => { if (c.lane === "friend" && has(c.display_name)) hits.push({ kind: tr("Vän"), hit: "friend", id: c.dap_id, name: c.display_name || "", sub: "" }); });
    if (want) projects().forEach((p) => {
      const seen = {};
      const add = (x) => { if (!x || seen[x] || !has(x.replace(/^.*\//, ""))) return; seen[x] = true; hits.push({ kind: tr("Fil"), hit: "file", id: p.id, path: x, name: x.replace(/^.*\//, ""), sub: p.name || "" }); };
      if (!Array.isArray(p.talk)) return;
      (p.talk || []).forEach((e) => add(e.path));
      (p.feed || []).forEach((e) => (e.paths || []).forEach(add));
    });
    const found = $("wsFound");
    if (found) setHtml(found, hits.slice(0, 12).map((h, n) => `<button class="${n ? "" : "on"}" data-ws="hit" data-hit="${h.hit}" data-id="${esc(h.id)}"${h.path ? ` data-path="${esc(h.path)}"` : ""}><span class="hKind">${esc(h.kind)}</span><span class="hName">${esc(h.name)}</span><span class="hSub">${esc(h.sub)}</span></button>`).join("")
      || `<div class="empty">${esc(tr("Inget hittat."))}</div>`);
  }
  function wsNeeds() {
    const w = waitingNow(), n = (list, one, many) => (list.length ? `<button class="needRow" data-go="waiting"><span>${esc(tr(list.length === 1 ? one : many, { n: list.length }))}</span><span class="nGo">›</span></button>` : "");
    const rows = n(w.held, "{n} fil väntar förseglad", "{n} filer väntar förseglade") + n(w.requests, "{n} vänförfrågan", "{n} vänförfrågningar")
      + n(w.proposals, "{n} förslag från din agent", "{n} förslag från din agent") + n(w.successions, "{n} vän har ny adress", "{n} vänner har ny adress")
      + w.projects.map((a) => projAskHtml(a, false)).join("");
    setHtml($("wsBox"), `<h3>${esc(tr("Behöver dig"))}</h3><button class="quiet tiny wsX" data-ws="overClose" aria-label="${esc(tr("Stäng"))}">✕</button>` + (rows || `<div class="empty">${esc(tr("Inget väntar på dig."))}</div>`));
  }
  document.addEventListener("input", (e) => { if (e.target && e.target.id === "wsFind") wsHits(e.target.value); });
  // The start page of a new project: what, and with whom; the steps of Nytt projekt follow, with both filled in.
  let startOpen = false, startWho = null, startFocus = false;
  function wsRender() {
    if (!state) return;
    const name = (state.me && state.me.display_name) || "";
    $("uAv").textContent = (name || "?").slice(0, 1).toUpperCase();
    $("uName").textContent = name;
    $("moreToggle").setAttribute("title", tr("Inställningar"));
    $("sideHide").setAttribute("aria-label", tr("Dölj sidofältet")); $("sideHide").setAttribute("title", tr("Dölj sidofältet"));
    $("sideShow").setAttribute("aria-label", tr("Visa sidofältet")); $("sideShow").setAttribute("title", tr("Visa sidofältet"));
    if (wsMode === "needs") wsNeeds();
    const start = startOpen && view === "home";
    document.body.classList.toggle("startPage", start);
    if (start) {
      const had = $("startText"), text = had ? had.value : "";
      const friends = state.contacts.filter((c) => c.lane === "friend");
      if (startWho && !friends.filter((f) => f.dap_id === startWho).length) startWho = null;
      setHtml($("startBox"), `<button class="quiet tiny wsX" data-ws="startClose" aria-label="${esc(tr("Stäng"))}">✕</button><div class="sIn"><h1>${esc(tr("Vad vill du bygga, och med vem?"))}</h1>`
        + `<div class="tBox"><textarea id="startText" rows="3" maxlength="4000" placeholder="${esc(tr("Beskriv idén med några ord…"))}" aria-label="${esc(tr("Beskriv idén med några ord…"))}"></textarea>`
        + `<div class="tBoxRow"><div class="sWith"><span class="small">${esc(tr("Med"))}</span>${friends.length ? friends.slice(0, 12).map((f) => `<button class="chip${startWho === f.dap_id ? " on" : ""}" data-ws="startWho" data-who="${esc(f.dap_id)}">${esc(f.display_name)}</button>`).join("") : `<button class="quiet tiny" data-go="meet">${esc(tr("+ Lägg till en vän först"))}</button>`}</div>`
        + `<button id="startGo" data-ws="startGo">${esc(tr("Börja"))}</button></div></div>`
        + `<p class="small sNote">${esc(tr("Inget skickas förrän du har gått igenom stegen och din vän också har tryckt Starta."))}</p></div>`);
      const box = $("startText");
      if (box && box !== had) box.value = text;
      if (box && startFocus) { startFocus = false; box.focus(); }
    } else setHtml($("startBox"), "");
  }
  async function wsPress(b, d) {
    const w = d.ws;
    if (w === "search" || w === "needs") return wsOver(w);
    if (w === "overClose") return wsOver("");
    if (w === "modalClose") return go(inSettings(under) ? "home" : under);
    if (w === "sideOff" || w === "sideOn") { document.body.classList.toggle("sideOff", w === "sideOff"); wsSet(WS_OFF, w === "sideOff" ? "1" : "0"); return wsFit(); }
    if (w === "start") { document.body.classList.remove("chatSide", "userMenu"); startOpen = true; startWho = null; startFocus = true; const t = $("startText"); if (t) t.value = ""; return view === "home" ? refresh(true) : go("home"); }
    if (w === "startClose") { startOpen = false; return refresh(true); }
    if (w === "startWho") { startWho = startWho === d.who ? null : d.who; return wsRender(); }
    if (w === "startGo") { const t = $("startText"), idea = t ? t.value.trim() : ""; startOpen = false; document.body.classList.remove("startPage"); return npStart(startWho, idea); }
    if (w === "open") return wsOpen(d.projId, d.path);
    if (w === "tab") { panelOn = Number(d.n); return wsPanel(); }
    if (w === "tabX") { const n = Number(d.n); panelTabs.splice(n, 1); if (n < panelOn || panelOn >= panelTabs.length) panelOn -= 1; if (panelOn < 0 && panelTabs.length) panelOn = 0; return wsPanel(); }
    if (w === "panelClose") { panelTabs = []; panelOn = -1; return wsPanel(); }
    if (w === "hit") {
      wsOver("");
      if (d.hit === "friend") return openPerson(d.id);
      const p = projById(d.id);
      if (!p) return;
      if (!Array.isArray(p.talk)) return projectPress(b, { proj: "go", projId: p.id });
      startOpen = false; feedFilter = p.id; try { localStorage.setItem("beta-dap_feed_open", feedFilter); } catch (e) {};
      if (view === "home") await refresh(true); else go("home");
      if (d.hit === "file" && d.path) { if (wsCanShow(p.id)) wsOpen(p.id, d.path); else talkPress(b, { talk: "download", projId: p.id, path: d.path }); }
    }
  }
  // Esc closes what lies on top; ⌘K (Ctrl K) opens search; Enter in search takes the first hit.
  document.addEventListener("keydown", (e) => {
    const c = document.body.classList;
    if (e.key === "Escape") {
      if (c.contains("wsOver")) { e.preventDefault(); return wsOver(""); }
      if (c.contains("userMenu")) return wsMenu(false);
      if (c.contains("modal")) { e.preventDefault(); return go(inSettings(under) ? "home" : under); }
      if (c.contains("startPage")) { startOpen = false; return refresh(true); }
      return;
    }
    if ((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && state) { e.preventDefault(); return wsOver(wsMode === "search" ? "" : "search"); }
    if (e.key === "Enter" && e.target && e.target.id === "wsFind") { const first = document.querySelector("#wsFound button"); if (first) { e.preventDefault(); first.click(); } }
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && e.target && e.target.id === "startText") { e.preventDefault(); $("startGo").click(); }
  });
  // A press outside the menu closes it; a press in the window that leads away closes the window.
  document.addEventListener("click", (e) => {
    const c = document.body.classList, at = e.target && e.target.closest ? e.target : null;
    if (!at) return;
    if (c.contains("userMenu") && !at.closest("#moreToggle") && !at.closest(".uTheme")) wsMenu(false);
    if (c.contains("wsOver")) { const b = at.closest("#wsBox button"); if (b && (b.dataset.go || b.dataset.proj === "go")) wsOver(""); }
  }, true);
  (function () { const m = window.matchMedia ? window.matchMedia("(min-width: 980px)") : null; const on = () => { if (state) go(view); }; if (m) { if (m.addEventListener) m.addEventListener("change", on); else if (m.addListener) m.addListener(on); } })();
  function renderFeed(first) {
    const rows = Array.isArray(state.projects) ? state.projects : [];
    const withFeed = rows.filter((p) => (p.feed || []).length);
    if (feedFilter && !rows.filter((p) => p.id === feedFilter).length) feedFilter = "";
    let items = [], soon = [];
    rows.forEach((p) => {
      if (feedFilter && p.id !== feedFilter) return;
      (p.feed || []).forEach((e) => { const l = feedLine(p, e); if (l) items.push(l); });
      soon = soon.concat(feedSoon(p));
    });
    items.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
    soon.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
    const show = !first && (items.length || soon.length || withFeed.length || rows.filter((p) => p.state === "started").length);
    const ownAi = !!(state.ai && aiOwn(!!state.me.remote)), canNp = Array.isArray(state.projects) && !state.me.lan && !state.me.device;
    const needs = waitingNow().total;
    const startHtml = (canNp ? `<button data-ws="start"><b>+</b>${esc(tr("Nytt projekt"))}</button>` : "")
      + `<button class="wsTool" data-ws="search"><b>⌕</b>${esc(tr("Sök"))}<span class="kbd">${WS_KEY}</span></button>`
      + (needs ? `<button class="wsTool needsBtn" data-ws="needs"><b>!</b>${esc(tr("Behöver dig"))}<span class="nCount">${needs}</span></button>` : "")
      + (ownAi ? `<button data-af="start"><b>⌁</b>${esc(tr("Koppla en AI"))}</button>` : "");
    setHtml($("feedStart"), startHtml); setHtml($("sideStart"), startHtml);
    if (!show) setHtml($("sideChips"), "");
    $("feed").hidden = !show;
    if (!show) document.body.classList.remove("chat", "chatSide");
    if (!show) return;
    // The projects beside (§2.13; no Alla, §2.17): those that run, those that wait, those that ended.
    const listed = rows.filter((p) => (p.feed || []).length || Array.isArray(p.talk));
    const chosen = feedFilter ? rows.filter((p) => p.id === feedFilter)[0] : null;
    const group = (p) => (p.state === "started" || p.state === "starting" ? 0 : p.state === "sent" || p.state === "paused" ? 1 : 2);
    const chip = (p) => { const n = feedFilter === p.id ? 0 : talkNew(p); return `<button class="chip${feedFilter === p.id ? " on" : ""}" data-feed-filter="${esc(p.id)}"><i class="dot ${["run", "wait", "end"][group(p)]}"></i><span class="cText"><span class="cName">${esc(p.name || "")}</span><span class="cSub">${esc(tr("med {name}", { name: p.friend_name }) + " · " + (together(p) ? tr("båda AI:erna arbetar") : waitAi(p) || projStateWord(p)))}</span></span>${n ? `<span class="cNew" title="${esc(tr("{n} nya", { n }))}">${n}</span>` : ""}</button>`; };
    const chipsHtml = listed.length > 1 || (listed.length === 1 && Array.isArray(listed[0].talk)) ? ["Pågår", "Väntar", "Slut"].map((word, g) => { const of = listed.filter((p) => group(p) === g); return of.length ? `<span class="wsGroup">${esc(tr(word))}</span>` + of.map(chip).join("") : ""; }).join("") : "";
    // Home is "Alla" (§2.17): there is no such row, and in the one sidebar Home is lit only while no project is open.
    setHtml($("feedChips"), chipsHtml); setHtml($("sideChips"), chipsHtml);
    const talk = !!(chosen && Array.isArray(chosen.talk));
    document.body.classList.toggle("chat", talk && baseView() === "home" && !startOpen);
    if (wideNow() && baseView() === "home") $("tabHome").classList.toggle("on", !(talk && !startOpen));
    if (!talk) document.body.classList.remove("chatSide");
    $("feedList").classList.toggle("talk", talk);
    const box = $("talkBox");
    if (talk) {
      setHtml($("feedList"), talkHtml(chosen));
      const canNote = projCan(chosen, "projects/note"), canDrop = projCan(chosen, "projects/drop");
      box.hidden = !canNote;
      setHtml(box, canNote ? `<div class="tBox" id="talkDrop" data-talk-box="${esc(chosen.id)}"><textarea id="talkText" rows="2" maxlength="4000" placeholder="${esc(tr("Skriv till agenterna…"))}" aria-label="${esc(tr("Skriv till agenterna…"))}"></textarea>`
        + `<div class="tBoxRow"><span class="small">${esc(tr(canDrop ? "AI:erna läser det nästa gång de arbetar. Släpp filer här för att lägga dem i projektet." : "AI:erna läser det nästa gång de arbetar."))}</span>`
        + `${canDrop ? `<button class="quiet tiny" data-talk="pick">${esc(tr("Lägg till fil"))}</button><input type="file" id="talkFile" multiple hidden>` : ""}<button class="tiny" id="talkSend" data-talk="send">${esc(tr("Skicka"))}</button></div></div>${talkReads(chosen)}` : "");
      talkFrames();
      // the newest is at the bottom: follow it when the conversation opens and when something new came
      const newest = chosen.id + "|" + ((chosen.talk[0] || {}).at || "") + "|" + (((chosen.feed || [])[0] || {}).at || "");
      const flow = $("talkFlow");
      if (flow && talkAt !== newest) { talkAt = newest; flow.scrollTop = flow.scrollHeight; }
      const seen = (chosen.talk[0] || {}).at;
      if (seen && talkSeen[chosen.id] !== seen) { talkSeen[chosen.id] = seen; try { localStorage.setItem("beta-dap_talk_seen", JSON.stringify(talkSeen)); } catch (e) {} }
      return;
    }
    box.hidden = true;
    talkAt = "";
    // First, one line for each project that runs, with the agents working (SCREEN.md §2.9).
    const running = rows.filter((p) => p.state === "started" && (!feedFilter || p.id === feedFilter)).map((p) => ({ html: `<div class="fItem" role="button" tabindex="0" data-feed-proj="${esc(p.id)}" data-feed-kind="running"><span class="av">${esc((p.name || "?").slice(0, 1).toUpperCase())}</span><div class="fBody"><div class="fWhat">${esc(p.name || "")}${working(p)}</div><div class="fDetail">${esc(projStateWord(p) + " · " + tr("slut {date}", { date: projDay(p.deadline) }) + (waitAi(p) ? " · " + waitAi(p) : ""))}</div></div></div>` }));
    setHtml($("feedList"), running.concat(soon, items.slice(0, 30)).map((x) => x.html).join("") || `<div class="empty">${esc(tr("Inget har hänt än."))}</div>`);
  }

  // ---- Koppla en AI, in steps (docs/SCREEN.md §2.7). The steps use the same names as the connect page:
  // ai/code, ai/answer, ai/confirm; nothing new on the agent's side. ----
  let af = null; // { step, app (which AI app the owner picked: only which steps to show), known: confirmed ids when it began, conn, drawn }
  const AF_STEPS = 6;
  const AF_APPS = [
    { v: "claude", name: "claude.ai", sub: "Webben, och Claude-appen i telefonen", logo: "aiHowClaude" },
    { v: "claude-app", name: "Claude-appen", sub: "På datorn", logo: "aiHowClaude" },
    { v: "claude-code", name: "Claude Code", sub: "I Terminal", logo: "aiHowClaude" },
    { v: "codex", name: "Codex", sub: "I Terminal", logo: "aiHowCodex" },
    // Antigravity runs on this computer and takes a line, not the door (its sign-in to a remote server is not checked).
    { v: "antigravity", name: "Antigravity", sub: "På datorn, med en rad", logo: "aiHowAntigravity" }];
  function afStart() {
    if (!state || !state.ai || !aiOwn(!!state.me.remote)) return toast(tr("Görs vid datorn: ha den framför dig."));
    af = { step: 1, app: null, known: aiConfirmed().map((c) => c.id), conn: null, drawn: "" };
    go("aiflow");
  }
  function afUrl() { return (state.ai && state.ai.door && state.ai.door.url) || ""; }
  function afFrame(n, title, body, btns) {
    return `<div class="flowTop">${esc(tr("Steg {n} av {m} · vid datorn", { n: Math.min(n, AF_STEPS), m: AF_STEPS }))}</div><div class="flowBar"><i style="width:${Math.round(Math.min(n, AF_STEPS) / AF_STEPS * 100)}%"></i></div>`
      + `<h2 class="t">${esc(title)}</h2>${body}<div class="flowBtns">${btns || ""}${n > 1 && n < 7 ? `<button class="quiet" data-af="back">${esc(tr("Tillbaka"))}</button>` : ""}<button class="quiet" data-af="close">${esc(n >= 7 ? tr("Till Hem") : tr("Avbryt"))}</button></div>`;
  }
  function renderAiFlow(far) {
    if (view !== "aiflow") return;
    if (!af || !state.ai || !aiOwn(far)) { af = null; return go("home"); }
    const door = state.ai.door;
    const ask = door && door.ask && !door.ask.project ? door.ask : null;
    const code = door && door.code && !door.code.project ? door.code : null;
    // The flow follows the agent: the tab opened (the digits are here), the AI said hello, the yes was given.
    const fresh = aiConns().filter((c) => af.known.indexOf(c.id) < 0);
    const done = fresh.filter((c) => c.confirmed)[0];
    const hello = fresh.filter((c) => !c.confirmed && c.heard && c.word)[0];
    if (done) af.step = 7;
    else if (hello && af.step < 6) af.step = 6;
    else if (ask && af.step < 5) af.step = 5;
    const sig = [af.step, af.app, code ? code.code : "", ask ? ask.id : "", hello ? hello.id + hello.word : "", done ? done.id : "", door && door.available ? 1 : 0].join("|");
    if (sig === af.drawn) return;
    af.drawn = sig;
    const url = afUrl();
    let html = "";
    if (!door) html = afFrame(1, tr("Koppla en AI"), `<p>${esc(tr("Den här datorn har ingen AI-dörr. Koppla en AI med en rad i stället."))}</p>`, `<button data-go="ailocal">${esc(tr("Gör en rad"))}</button>`);
    else if (af.step === 1) {
      html = afFrame(1, tr("Vilken AI vill du koppla?"), `<div class="pick">${AF_APPS.map((a) => `<button class="pickBtn${af.app === a.v ? " on" : ""}" data-af="vendor" data-v="${esc(a.v)}">${brandSvg(a.logo)}<span>${esc(tr(a.name))}<span class="small">${esc(tr(a.sub))}</span></span></button>`).join("")}</div>`
        + (door.available ? "" : `<p>${esc(tr("AI-dörren nås inte just nu. Koden kan visas när datorn når reläet igen."))}</p>`)
        + `<p class="small">${esc(tr("Din AI når bara de projekt du väljer den för, när ni båda startat dem."))}</p>`);
    } else if (af.step === 2) {
      html = afFrame(2, tr("Kopiera den här adressen"), `<p>${esc(tr("Det är adressen till DAP-Share i molnet. Du klistrar in den i din AI i nästa steg."))}</p><pre class="qr" id="afUrl">${esc(url)}</pre>`,
        `<button data-af="copy_url">${esc(tr("Kopiera adressen"))}</button><button class="quiet" data-af="next">${esc(tr("Nästa"))}</button>`);
    } else if (af.step === 3) {
      let how = "";
      const cmd = af.app === "codex" ? "[mcp_servers.dap-share-cloud]\nurl = " + JSON.stringify(url) + "\n" : "claude mcp add --scope user --transport http dap-share-cloud " + url;
      const cmdBox = `<pre class="qr" id="afCmd">${esc(cmd)}</pre>`;
      if (af.app === "claude-code") how = `<p>${esc(tr("Kör den här raden i Terminal:"))}</p>${cmdBox}<ol class="how"><li>${esc(tr("Starta Claude Code och skriv /mcp."))}</li><li>${esc(tr("Välj dap-share-cloud. Tryck inte Authenticate än."))}</li></ol>`;
      else if (af.app === "codex") how = `<p>${esc(tr("Lägg till i filen ~/.codex/config.toml och spara:"))}</p>${cmdBox}<p>${esc(tr("I nästa steg kör du i Terminal:"))}</p><pre class="qr">codex mcp login dap-share-cloud</pre>`;
      else how = `<ol class="how"><li>${esc(tr("Öppna claude.ai i webbläsaren:"))} <a href="https://claude.ai/settings/connectors" target="_blank" rel="noopener">${esc(tr("Öppna Connectors i claude.ai"))}</a></li>`
        + `<li>${esc(tr("Tryck Add custom connector."))}</li><li>${esc(tr("Name: DAP-Share"))}</li><li>${esc(tr("URL: klistra in adressen (Cmd+V)."))}</li><li>${esc(tr("Lämna Advanced settings tomt. Tryck Add."))}</li>`
        + `<li><b>${esc(tr("Tryck inte Connect än."))}</b></li></ol>` + (af.app === "claude-app" ? `<p class="small">${esc(tr("Claude-appen på datorn får kopplingen från claude.ai: lägg till den där en gång."))}</p>` : "");
      html = afFrame(3, af.app === "claude-code" ? tr("Lägg till DAP-Share i Claude Code") : af.app === "codex" ? tr("Lägg till DAP-Share i Codex") : tr("Lägg till DAP-Share i claude.ai"), how,
        (af.app === "claude-code" || af.app === "codex" ? `<button class="quiet" data-af="copy_cmd">${esc(tr("Kopiera"))}</button>` : "") + `<button data-af="next">${esc(tr("Klart, nästa"))}</button>`);
    } else if (af.step === 4) {
      const where = af.app === "claude-code" ? tr("I Claude Code: välj dap-share-cloud i /mcp och tryck Authenticate.") : af.app === "codex" ? tr("Kör codex mcp login dap-share-cloud i Terminal.") : tr("Tryck nu Connect bredvid DAP-Share i claude.ai.");
      html = afFrame(4, tr("Tryck Connect och skriv koden"), `<p>${esc(where)} ${esc(tr("En flik öppnas och frågar efter en kod. Skriv den här:"))}</p>`
        + (code ? `<div class="bigCode" id="afCode">${esc(code.code)}</div><p class="small">${esc(tr("Väntar på fliken … Koden gäller till {time}, två försök.", { time: projTime(code.expires_at, null) }))}</p>`
          : door.available ? `<p class="small">${esc(tr("hämtar …"))}</p>` : `<p>${esc(tr("AI-dörren nås inte just nu. Koden kan visas när datorn når reläet igen."))}</p>`)
        + `<p class="small">${esc(tr("Öppnas ingen flik? Tillåt popup-fönster för claude.ai och tryck Connect igen."))}</p>`,
        code ? `<button class="quiet" data-af="copy_code">${esc(tr("Kopiera koden"))}</button>` : "");
      if (!code && door.available && !af.asked) { af.asked = true; post("ai/code", {}).then((r) => { if (r && r.error) toast(tr("Gick inte: ") + trServer(r.error)); refresh(); }, () => {}); }
    } else if (af.step === 5) {
      html = ask ? afFrame(5, tr("Stämmer siffrorna?"), `<p>${esc(tr("Fliken visar fyra siffror. Är det samma som här?"))}</p><div class="bigCode" id="afDigits">${esc(String(ask.digits).split("").join(" "))}</div>`
        + `<label class="fld"><span class="small">${esc(tr("Namn"))}</span><input id="afName" maxlength="40" value="${esc(ask.name || "")}"></label>`
        + `<p><b>${esc(tr("Har någon bett dig om det här? Tryck Nej."))}</b></p>`,
        `<button id="afYes" data-af="answer" data-ask="${esc(ask.id)}" data-yes="1">${esc(tr("Ja, koppla"))}</button><button class="quiet" data-af="answer" data-ask="${esc(ask.id)}" data-yes="0">${esc(tr("Nej"))}</button>`)
        : afFrame(5, tr("Stämmer siffrorna?"), `<p>${esc(tr("Väntar på fliken … Gick tiden ut? Gå tillbaka och visa en ny kod."))}</p>`);
    } else if (af.step === 6) {
      html = afFrame(6, tr("Säg hej"), `<p>${esc(tr("Skriv det här i din AI:"))}</p><pre class="qr" id="afHello">Run dap_whoami</pre><p class="small">${esc(tr("Frågar den om lov: välj Tillåt alltid för DAP-Share."))}</p>`
        + (hello ? `<div class="bigCode" id="afWord">${esc(hello.word)}</div><p><b>${esc(tr("Sa den {word}?", { word: hello.word }))}</b></p><p class="small">${esc(tr("Säger någon åt dig vad du ska svara? Tryck Nej."))}</p>` : `<p class="small">${esc(tr("Väntar på din AI …"))}</p>`),
        (hello ? `<button id="afConfirm" data-ai="confirm" data-ai-id="${esc(hello.id)}" data-yes="1">${esc(tr("Ja, den sa {word}", { word: hello.word }))}</button><button class="quiet" data-ai="confirm" data-ai-id="${esc(hello.id)}" data-yes="0">${esc(tr("Nej"))}</button>` : "")
        + `<button class="quiet" data-af="copy_hello">${esc(tr("Kopiera"))}</button>`);
    } else {
      html = afFrame(7, tr("{ai} är kopplad", { ai: done ? done.name : "" }), `<p>${esc(tr("Din AI når aldrig knappen, slussen, vännerna eller innehållet, utom i de projekt du väljer den för, när ni båda startat dem."))}</p>`,
        Array.isArray(state.projects) ? `<button data-np="start">${esc(tr("Starta ett projekt"))}</button>` : "");
    }
    setHtml($("aiFlow"), html);
  }
  async function afPress(b, d) {
    if (!af && d.af !== "start") return;
    switch (d.af) {
      case "start": return afStart();
      case "close": af = null; return go("home");
      case "back": af.step = Math.max(1, af.step - 1); af.asked = false; break;
      case "vendor":
        if (d.v === "antigravity") { af = null; aiFresh = null; go("ailocal"); $("aiVendorIn").value = "antigravity"; return refresh(true); }
        af.app = d.v; af.step = 2; break;
      case "next": af.step += 1; break;
      case "copy_url": { const ok = await copyText(afUrl()); toast(tr(ok ? "Kopierat." : "Markera raderna och kopiera dem själv")); if (ok) af.step = 3; break; }
      case "copy_cmd": case "copy_code": case "copy_hello": { const el = $(d.af === "copy_cmd" ? "afCmd" : d.af === "copy_code" ? "afCode" : "afHello"); const ok = el ? await copyText(el.textContent) : false; toast(tr(ok ? "Kopierat." : "Markera raderna och kopiera dem själv")); return; }
      case "answer": {
        let r = null;
        try { r = await post("ai/answer", { id: d.ask, yes: d.yes === "1", name: ($("afName") ? $("afName").value : "").trim() }); } catch (e) { r = { error: tr("datorn svarar inte") }; }
        if (r && r.error) toast(tr("Gick inte: ") + trServer(r.error));
        else if (d.yes === "1") af.step = 6;
        else { af = null; return go("home"); }
        break;
      }
      default: return;
    }
    if (af) af.drawn = "";
    return refresh();
  }

  // ---- Nytt projekt, in steps (docs/SCREEN.md §2.8): the same projects/new as the form on a friend's
  // page, then projects/ai for the AI chosen, and friends/level for the friend's level. ----
  let np = null; // { step, friend, name, idea, files: {"place/name": true}, deadline (ms), report, conn, lv3, list, drawn }
  const NP_STEPS = 6;
  function npStart(friend, idea) {
    np = { step: friend ? 2 : 1, friend: friend || null, name: "", idea: idea || "", files: {}, deadline: Date.now() + 7 * 86400000, report: 24, conn: null, lv3: false, list: null, drawn: "" };
    const ok = aiConfirmed();
    if (ok.length === 1) np.conn = ok[0].id;
    go("newproj");
  }
  // Keeps what was typed before a step is drawn again.
  function npKeep() {
    if (!np) return;
    if ($("npName")) np.name = $("npName").value;
    if ($("npIdea")) np.idea = $("npIdea").value;
    if ($("npDeadline")) { const t = Date.parse(inputIso($("npDeadline").value) || ""); if (!isNaN(t)) np.deadline = t; }
    [].forEach.call(document.querySelectorAll("#npFiles input"), (i) => { const k = i.getAttribute("data-np-file"); if (i.checked) np.files[k] = true; else delete np.files[k]; });
  }
  function npFrame(n, title, body, btns) {
    // With GitHub offered there is one step more, between the AI and the summary (docs/GITHUB.md §2).
    const m = NP_STEPS + (ghOffered() ? 1 : 0);
    const at = n === "gh" ? 6 : Math.min(n, NP_STEPS) + (ghOffered() && n >= 6 ? 1 : 0);
    if (n === "gh") n = 5.5;
    return `<div class="flowTop">${esc(tr("Steg {n} av {m}", { n: at, m }))}</div><div class="flowBar"><i style="width:${Math.round(at / m * 100)}%"></i></div>`
      + `<h2 class="t">${esc(title)}</h2>${body}<div class="flowBtns">${btns || ""}${n > 1 && n < 7 ? `<button class="quiet" data-np="back">${esc(tr("Tillbaka"))}</button>` : ""}<button class="quiet" data-np="close">${esc(n >= 7 ? tr("Till Hem") : tr("Avbryt"))}</button></div>`;
  }
  async function npList() {
    const out = [];
    for (const place of ["library", "share"]) {
      let r = null;
      try { r = await api("GET", "files", { place }); } catch (e) { r = null; }
      ((r && r.files) || []).forEach((f) => out.push({ place, name: f.name, size: f.size }));
    }
    if (!np) return;
    np.list = out;
    np.drawn = "";
    renderNp();
  }
  function renderNp() {
    if (view !== "newproj") return;
    if (!np || !Array.isArray(state.projects)) { np = null; return go("home"); }
    const friends = state.contacts.filter((c) => c.lane === "friend" && !c.blocked);
    const c = friends.filter((x) => x.dap_id === np.friend)[0];
    const fname = c ? c.display_name : "";
    const ok = aiConfirmed();
    const sig = [np.step, np.friend, np.list ? np.list.length : -1, np.report, np.conn, np.lv3, c ? levelNow(c) : "", ok.map((x) => x.id).join(","), friends.length, ghOffered(), np.gh ? np.gh.repo + "/" + np.gh.folder : "", ghSig()].join("|");
    if (sig === np.drawn) return;
    npKeep(); // what was typed stays when the step is drawn again
    np.drawn = sig;
    let html = "";
    if (np.step === 1) {
      html = npFrame(1, tr("Vem gör du det med?"), friends.length
        ? `<div class="pick">${friends.map((f) => `<button class="pickBtn${np.friend === f.dap_id ? " on" : ""}" data-np="friend" data-who="${esc(f.dap_id)}"><span class="av">${esc((f.display_name || "?").slice(0, 1).toUpperCase())}</span><span>${esc(f.display_name)}<span class="small">${esc(tr("Nivå {n}", { n: levelNow(f) }))}</span></span></button>`).join("")}</div>`
        : `<p>${esc(tr("Ett projekt görs med en vän. Lägg till en vän först."))}</p>`,
        `<button class="quiet" data-go="meet">${esc(tr("+ Lägg till en vän först"))}</button>`);
    } else if (np.step === 2) {
      html = npFrame(2, tr("Namn och idé"), `<label class="fld"><span class="small">${esc(tr("Namn"))}</span><input id="npName" maxlength="80" value="${esc(np.name)}" placeholder="${esc(tr("Till exempel: Resplan för Lissabon"))}"></label>`
        + `<label class="fld"><span class="small">${esc(tr("Idén: vad ska era AI:er göra?"))}</span><textarea id="npIdea" rows="7" maxlength="65536">${esc(np.idea)}</textarea></label>`
        + `<p class="small">${esc(tr("Idén blir projektets uppdrag (BRIEF). {name} kan lägga till innan ni startar.", { name: fname }))}</p>`,
        `<button id="npNext2" data-np="next">${esc(tr("Nästa"))}</button>`);
    } else if (np.step === 3) {
      if (!np.list) npList();
      const WHERE = { library: tr("Bibliotek"), share: tr("Delat") };
      html = npFrame(3, tr("Filer (om du vill)"), `<p>${esc(tr("Kryssa i filer från ditt bibliotek eller den delade mappen. De följer med till {name}.", { name: fname }))}</p>`
        + `<div id="npFiles">${!np.list ? esc(tr("hämtar …")) : np.list.length ? np.list.map((f) => { const k = f.place + "/" + f.name; return `<label class="chk"><input type="checkbox" data-np-file="${esc(k)}"${np.files[k] ? " checked" : ""}> ${esc(f.name)} <span class="small">${esc(WHERE[f.place])} · ${esc(kb(f.size || 0))}</span></label>`; }).join("") : esc(tr("Inget i biblioteket eller den delade mappen."))}</div>`,
        `<button data-np="next">${esc(Object.keys(np.files).length ? tr("Nästa") : tr("Hoppa över"))}</button>`);
    } else if (np.step === 4) {
      const every = np.report === "continuous" ? 1 : np.report;
      const wakes = Math.max(0, Math.floor((np.deadline - Date.now()) / (every * 3600000)));
      html = npFrame(4, tr("Deadline och rapporter"), `<label class="fld"><span class="small">${esc(tr("Deadline"))}</span><input type="datetime-local" id="npDeadline" value="${esc(localInput(np.deadline))}" max="${esc(localInput(Date.now() + 30 * 86400000))}"></label>`
        + `<p class="small">${esc(tr("Hur ofta skriver era AI:er en rapport? Så vet ni båda vad din AI:s krediter går till."))}</p>`
        + `<div class="chips">${REPORT_EVERY.map((x) => `<button class="chip${String(np.report) === String(x) ? " on" : ""}" data-np="report" data-every="${esc(String(x))}">${esc(tr(x === "continuous" ? "Kontinuerligt" : REPORT_WORD[x]))}</button>`).join("")}</div>`
        + `<p class="small" id="npWakes">${esc(tr("ungefär {n} väckningar av din AI till {date}", { n: wakes, date: projDay(new Date(np.deadline).toISOString()) }))}</p>`,
        `<button data-np="next">${esc(tr("Nästa"))}</button>`);
    } else if (np.step === 5) {
      const lv = c ? levelNow(c) : 1;
      const levels = c && hasLevel(c) ? `<h3 class="how">${esc(tr("{name}s nivå", { name: fname }))}</h3><div class="pick">`
        + `<button class="pickBtn${lv === 2 ? " on" : ""}" data-np="level" data-lv="2"><span>${esc(tr("Nivå 2"))}<span class="small">${esc(tr("Gröna filer går rakt in. Annat väntar på ditt ja."))}</span></span></button>`
        + `<button class="pickBtn${lv === 3 ? " on" : ""}" data-np="level" data-lv="3"><span>${esc(tr("Nivå 3"))}<span class="small">${esc(tr("Allt går rakt in i projektet. AI:erna arbetar fritt."))}</span></span></button></div>`
        + (np.lv3 && lv !== 3 ? `<div class="levelAsk" id="npLevelAsk"><span>${esc(tr("Nivå 3 för {name}? Allt {name} skickar går rakt in, även program i era projekt. Du blir inte tillfrågad igen förrän du sänker nivån.", { name: fname }))}</span><span><button class="danger" data-np="level3">${esc(tr("Ja, nivå 3"))}</button> <button class="quiet" data-np="level_no">${esc(tr("Nej"))}</button></span></div>` : "") : "";
      html = npFrame(5, tr("Din AI"), (ok.length ? `<div class="pick">${ok.map((x) => `<button class="pickBtn${np.conn === x.id ? " on" : ""}" data-np="ai" data-conn="${esc(x.id)}"><span>${esc(x.name)}<span class="small">${esc(x.vendor_label || "")}</span></span></button>`).join("")}<button class="pickBtn${np.conn ? "" : " on"}" data-np="ai" data-conn=""><span>${esc(tr("Ingen AI än"))}<span class="small">${esc(tr("Välj på projektets sida senare"))}</span></span></button></div>`
        : `<p>${esc(tr("Ingen AI kopplad än. Projektet kan skickas ändå; välj AI före start."))}</p>` + (state.ai && aiOwn(!!state.me.remote) ? `<button class="quiet" data-af="start">${esc(tr("Koppla en AI"))}</button>` : ""))
        + levels, `<button data-np="next">${esc(tr("Nästa"))}</button>`);
    } else if (np.step === "gh") {
      const on = gh && gh.on === "np";
      html = npFrame("gh", on && gh.s === "code" ? tr("Logga in på GitHub") : on ? tr("Vilket repo?") : tr("Arbeta i ett GitHub-repo?"),
        on ? ghPanelHtml()
          : np.gh ? `<div class="projSummary" id="npGhChosen"><b>${GH_LOGO} ${esc(np.gh.repo)}</b>${np.gh.folder ? ` <span class="small">· ${esc(tr("mapp {folder}/", { folder: np.gh.folder }))}</span>` : ""}<div class="projLine">${esc(tr("Båda AI:ernas arbete går till en gren och en pull request, vid varje rapport."))}</div><div class="ghBtns"><button class="quiet tiny" data-gh="connect">${esc(tr("Ändra"))}</button><button class="quiet tiny" data-gh="np_drop">${esc(tr("Ta bort"))}</button></div></div>`
          : `<p>${esc(tr("Om du vill. Din AI och {name}s AI arbetar i projektet som vanligt. DAP-Share lägger deras arbete på en gren och i en pull request. Ingen AI kan slå ihop: det gör du.", { name: fname }))}</p><p class="small">${esc(tr("{name}s filer går dit av sig själva bara på nivå 3; annars frågar DAP-Share dig först. Kör repot program på en pull request (GitHub Actions), körs de på det som ligger på grenen.", { name: fname }))}</p><div class="ghBtns"><button class="quiet" id="npGhConnect" data-gh="connect">${GH_LOGO} ${esc(tr("Koppla GitHub"))}</button></div>`,
        on ? "" : `<button id="npGhNext" data-np="next">${esc(np.gh ? tr("Nästa") : tr("Hoppa över"))}</button>`);
    } else if (np.step === 6) {
      const conn = np.conn ? aiById(np.conn) : null;
      const n = Object.keys(np.files).length;
      html = npFrame(6, tr("Skicka till {name}?", { name: fname }), `<div class="sumGrid">`
        + `<span>${esc(tr("Med"))}</span><span>${esc(fname)}${c ? " · " + esc(tr("Nivå {n}", { n: levelNow(c) })) : ""}</span>`
        + `<span>${esc(tr("Namn"))}</span><span>${esc(np.name)}</span>`
        + `<span>${esc(tr("Idé"))}</span><span>${esc(np.idea.length > 160 ? np.idea.slice(0, 160) + " …" : np.idea)}</span>`
        + `<span>${esc(tr("Filer"))}</span><span>${esc(n ? tr(n === 1 ? "{n} fil" : "{n} filer", { n }) : tr("inga"))}</span>`
        + `<span>${esc(tr("Deadline"))}</span><span>${esc(projDay(new Date(np.deadline).toISOString()) + " " + projTime(new Date(np.deadline).toISOString(), null))}</span>`
        + `<span>${esc(tr("Rapport"))}</span><span>${esc(tr(REPORT_WORD[np.report]))}</span>`
        + `<span>${esc(tr("Din AI"))}</span><span>${esc(conn ? conn.name : tr("Ingen AI än"))}</span>`
        + (np.gh ? `<span>GitHub</span><span id="npGhSum">${esc(np.gh.repo + (np.gh.folder ? " · " + np.gh.folder + "/" : ""))}</span>` : "") + `</div>`
        + (np.gh ? `<p class="small">${esc(tr("Ingen AI får en GitHub-nyckel. Ingen AI kan slå ihop. {name} ser repot i uppdraget före start.", { name: fname }))}</p>` : "")
        + `<p class="small">${esc(tr("Inget startar förrän ni båda trycker Starta samarbetet. {name} kan lägga till eller säga nej tack.", { name: fname }))}</p>`,
        `<button id="npSend" data-np="send">${esc(tr("Skicka till {name}", { name: fname }))}</button>`);
    } else {
      html = npFrame(7, tr("Skickat till {name}", { name: fname }), `<p>${esc(tr("{name} ser: Nytt projekt från {me}. Du ser det under Väntar när {name} svarar.", { name: fname, me: state.me.display_name }))}</p>`,
        `<button data-proj="go" data-proj-id="${esc(np.made || "")}">${esc(tr("Öppna projektet"))}</button>`);
    }
    setHtml($("npFlow"), html);
    ghRestore();
  }
  async function npPress(b, d) {
    if (d.np === "start") return npStart(d.who || null);
    if (!np) return;
    npKeep();
    const c = state.contacts.filter((x) => x.dap_id === np.friend)[0];
    switch (d.np) {
      case "close": np = null; if (gh && gh.on === "np") { ghStop(); gh = null; } return go("home");
      case "back":
        if (gh && gh.on === "np") { ghStop(); gh = null; }
        np.step = np.step === "gh" ? 5 : np.step === 6 && ghOffered() ? "gh" : Math.max(1, np.step - 1); break;
      case "friend": np.friend = d.who; np.step = 2; break;
      case "next":
        if (np.step === 2 && !np.name.trim()) return toast(tr("Projektet behöver ett namn"));
        if (np.step === 4 && (np.deadline <= Date.now() || np.deadline > Date.now() + 30 * 86400000 + 60000)) return toast(tr("Välj en deadline inom 30 dagar"));
        np.step = np.step === "gh" ? 6 : np.step === 5 && ghOffered() ? "gh" : np.step + 1; break;
      case "report": np.report = d.every === "continuous" ? "continuous" : Number(d.every); break;
      case "ai": np.conn = d.conn || null; break;
      case "level": if (!c) return; if (Number(d.lv) === 3) { if (levelNow(c) !== 3) np.lv3 = true; } else { np.lv3 = false; await setLevel(c.dap_id, 2); } break;
      case "level_no": np.lv3 = false; break;
      case "level3": np.lv3 = false; if (c) await setLevel(c.dap_id, 3); break;
      case "send": {
        const body = { friend: np.friend, name: np.name.trim(), description: (np.idea.split("\n")[0] || "").slice(0, 200),
          // The friend has no GitHub field to read (the protocol is closed), so the repository is said in the brief both owners agree to.
          brief: np.idea + (np.gh ? "\n\n" + tr("GitHub: filerna under files/ i det här projektet går till {repo}, på en gren och i en pull request, vid varje rapport. Ingen AI kan slå ihop.", { repo: np.gh.repo + (np.gh.folder ? " (" + np.gh.folder + "/)" : "") }) : ""),
          files: Object.keys(np.files).map((k) => { const i = k.indexOf("/"); return { place: k.slice(0, i), name: k.slice(i + 1) }; }),
          deadline: inputIso(localInput(np.deadline)), tz: myTz(), report_every: np.report };
        let r = null;
        try { r = await post("projects/new", body); } catch (e) { r = { error: tr("datorn svarar inte") }; }
        if (r && (r.error || r.ok === false)) return toast(tr("Gick inte: ") + trServer(r.error || r.reason || ""));
        const id = r && r.project ? r.project.id : null;
        np.made = id;
        if (id && np.conn) {
          let a = null;
          try { a = await post("projects/ai", { id, conn: np.conn }); } catch (e) { a = null; }
          if (a && a.ask === "other_friend") { projAiWarn = { id, conn: a.conn, other: a.other, friend: a.friend }; projAiOpen = id; toast(tr("Välj AI på projektets sida")); }
          else if (a && a.error) toast(tr("Gick inte: ") + trServer(a.error));
        }
        if (id && np.gh) ghSay(await ghCall("github/connect", { id, repo: np.gh.repo, folder: np.gh.folder }));
        np.step = 7;
        break;
      }
      default: return;
    }
    np.drawn = "";
    return refresh();
  }
  document.addEventListener("input", (e) => {
    if (!np || !e.target || e.target.id !== "npDeadline") return;
    const t = Date.parse(inputIso(e.target.value) || "");
    if (isNaN(t)) return;
    np.deadline = t;
    const every = np.report === "continuous" ? 1 : np.report;
    if ($("npWakes")) $("npWakes").textContent = tr("ungefär {n} väckningar av din AI till {date}", { n: Math.max(0, Math.floor((t - Date.now()) / (every * 3600000))), date: projDay(new Date(t).toISOString()) });
  });
  // ---- GitHub in a project (docs/GITHUB.md): one owner connects a repository, and both AIs' work goes to
  // a branch and one pull request. Every press is the computer's own screen's; a phone reads the row. ----
  const GH_LOGO = '<svg class="brand gh" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/></svg>';
  const GH_DEVICE = "https://github.com/login/device";
  const ghOffered = () => !!(state && state.github && state.github.available);
  // Only GitHub's own pages are ever linked, whatever the agent's answer holds.
  const ghPrUrl = (u) => (typeof u === "string" && /^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/pull\/\d+$/.test(u) ? u : "");
  const ghInstallUrl = (u) => (typeof u === "string" && /^https:\/\/github\.com\/apps\/[a-z0-9-]+\/installations\/new$/.test(u) ? u : "");
  const ghFolderOk = (f) => { const parts = f.trim().replace(/^\/+|\/+$/g, "").split("/").filter((x) => x !== ""); return parts.length <= 5 && parts.every((x) => /^[A-Za-z0-9_][A-Za-z0-9_. -]{0,99}$/.test(x) && x === x.trim()); };
  let gh = null; // { on: "np" | project id | "signin", s: "code" | "pick", repos, install, repo, folder (as typed), shown (as drawn) }
  let ghTimer = null, ghAsking = false, ghDropAsk = null, ghMergeAsk = null;
  const ghSig = () => (gh ? [gh.on, gh.s, gh.repos ? gh.repos.length : -1, gh.repo, gh.shown].join(",") : "") + "|" + (state.github ? [state.github.signed_in, state.github.pending ? state.github.pending.user_code : ""].join(",") : "");
  function ghStop() { if (ghTimer) clearInterval(ghTimer); ghTimer = null; }
  async function ghCall(name, body) { let r = null; try { r = await post(name, body || {}); } catch (e) { r = { error: tr("datorn svarar inte") }; } return r || {}; }
  function ghSay(r) { if (r && (r.error || r.ok === false)) { toast(tr("Gick inte: ") + trServer(r.error || r.reason || "")); return false; } return true; }
  function ghRedraw() { if (np) np.drawn = ""; return refresh(); }
  // After a redraw the folder box holds what was typed, which is what Koppla sends.
  function ghRestore() { const f = $("ghFolder"); if (f && gh && f.value !== gh.folder && document.activeElement !== f) f.value = gh.folder; }
  // While the code waits: ask the agent every few seconds whether GitHub has said yes (the agent keeps GitHub's own pace).
  function ghWatch() {
    ghStop();
    ghTimer = setInterval(async () => {
      if (!gh || gh.s !== "code") return ghStop();
      if (ghAsking) return; // one question at a time, however slow the answer
      ghAsking = true;
      const r = await ghCall("github/poll");
      ghAsking = false;
      if (!gh || gh.s !== "code") return;
      if (r.signed_in) { ghStop(); if (gh.on === "signin") { gh = null; return ghRedraw(); } return ghRepos(); }
      if (r.error || r.ok === false) { ghStop(); gh = null; ghSay(r); return ghRedraw(); }
    }, 3000);
  }
  async function ghRepos() {
    if (!gh) return;
    gh.s = "pick"; gh.repos = null;
    const r = await ghCall("github/repos");
    if (!gh) return;
    if (!ghSay(r)) { gh = null; return ghRedraw(); }
    gh.repos = (r.repos || []).filter((x) => x && typeof x.repo === "string");
    gh.install = ghInstallUrl(r.install_url);
    if (gh.repos.length === 1) gh.repo = gh.repos[0].repo;
    return ghRedraw();
  }
  // The sign-in code, then the repository and its folder: the same panel in Nytt projekt and on a project's page.
  function ghPanelHtml() {
    const g = state.github || {};
    if (gh.s === "code") {
      const p = g.pending;
      return `<div class="ghBox" id="ghCode"><p>${esc(tr("På den här datorn: öppna github.com/login/device och skriv koden:"))}</p>`
        + `<div class="ghCode mono" id="ghCodeText">${esc(p ? p.user_code : "…")}</div>`
        + `<p class="small">${esc(p ? tr("Väntar på GitHub … Koden gäller till {time}.", { time: projTime(p.expires_at, null) }) : tr("hämtar …"))}<br>${esc(tr("På GitHubs sida väljer du vilka repon DAP-Share får nå."))}</p>`
        + `<div class="ghBtns"><a id="ghOpen" href="${GH_DEVICE}" target="_blank" rel="noopener noreferrer">${esc(tr("Öppna GitHub"))}</a><button class="quiet" data-gh="cancel">${esc(tr("Avbryt"))}</button></div></div>`;
    }
    const again = `<button class="quiet tiny" data-gh="repos">${esc(tr("Titta igen"))}</button>`;
    const install = gh.install ? `<a id="ghInstall" href="${esc(gh.install)}" target="_blank" rel="noopener noreferrer">${esc(tr("Välj repon på GitHubs sida"))}</a> ` : "";
    if (!gh.repos) return `<div class="ghBox" data-gh-wait="1"><p>${esc(tr("hämtar …"))}</p><div class="ghBtns"><button class="quiet" data-gh="close">${esc(tr("Avbryt"))}</button></div></div>`;
    if (!gh.repos.length) return `<div class="ghBox" data-gh-none="1"><p>${esc(tr("DAP-Share når inget repo än. Välj ett på GitHubs sida, och tryck sedan Titta igen."))}</p><div class="ghBtns">${install}${again}<button class="quiet" data-gh="close">${esc(tr("Avbryt"))}</button></div></div>`;
    return `<div class="ghBox" id="ghPick"><div class="pick">${gh.repos.map((x) => `<button class="pickBtn${gh.repo === x.repo ? " on" : ""}" data-gh="repo" data-repo="${esc(x.repo)}">${GH_LOGO}<span>${esc(x.repo)}<span class="small">${esc(tr(x.private ? "privat" : "öppet för alla"))} · ${esc(x.base || "")}</span></span></button>`).join("")}</div>`
      + (gh.repo ? `<label class="fld" style="margin-top:14px"><span class="small">${esc(tr("Mapp i repot (tom = hela repot)"))}</span><input id="ghFolder" maxlength="400" value="${esc(gh.shown || "")}" placeholder="docs"></label>`
        + `<p class="small">${esc(tr("Ett projekt rymmer högst 50 filer en sida, en mappnivå djupt: välj mappen arbetet ligger i. Filer under .github/ ändras aldrig: de är program som GitHub kör."))}</p>` : "")
      + `<div class="ghBtns">${gh.repo ? `<button id="ghDone" data-gh="done">${esc(gh.on === "np" ? tr("Klar") : tr("Koppla"))}</button>` : ""}<button class="quiet" data-gh="close">${esc(tr("Avbryt"))}</button></div>`
      + `<p class="small">${esc(tr("Saknas repot?"))} ${install}${again}</p></div>`;
  }
  // What stays behind, in the agent's own counts (docs/GITHUB.md §4).
  function ghLeftLine(left) {
    const l = left || {}, out = [];
    if (l.deep) out.push(tr("{n} djupare än en mapp", { n: l.deep }));
    if (l.big) out.push(tr("{n} över 25 MiB", { n: l.big }));
    if (l.held) out.push(tr("{n} program som väntar", { n: l.held }));
    if (l.newer) out.push(tr("{n} som projektet redan ändrat", { n: l.newer }));
    if (l.full) out.push(tr("{n} som inte fick plats", { n: l.full }));
    if (l.friend) out.push(tr("{n} från din vän som väntar på ditt ja", { n: l.friend }));
    return out.length ? tr("Följer inte med: ") + out.join(", ") : "";
  }
  const GH_ERR = { signed_out: "Logga in på GitHub igen", no_access: "DAP-Share når inte det repot. Välj det på GitHubs sida.", network: "GitHub svarar inte. Försök igen.", conflict: "Grenen ändrades på GitHub. DAP-Share försöker igen.", refused: "GitHub sa nej" };
  function ghTileHtml(p, far) {
    const g = p.github, id = esc(p.id);
    let html = "";
    if (g) {
      const url = ghPrUrl(g.pr_url);
      const PR = { open: tr("öppen"), merged: tr("sammanslagen"), closed: tr("stängd") };
      const line = g.pr ? [tr("Pull request #{n}", { n: g.pr }), PR[g.pr_state] || "", tr(g.changed === 1 ? "{n} fil ändrad" : "{n} filer ändrade", { n: g.changed || 0 }), g.pushed_at ? tr("uppdaterad {when}", { when: aiWhen(g.pushed_at) }) : ""].filter((x) => x).join(" · ")
        : tr("Ingen pull request än. Den görs vid nästa rapport.");
      const left = ghLeftLine(g.left);
      html += `<div class="projSummary" id="ghTile"><b>${GH_LOGO} ${esc(g.repo || "")}</b>${g.folder ? ` <span class="small">· ${esc(tr("mapp {folder}/", { folder: g.folder }))}</span>` : ""}`
        + `<div class="mono">${esc((g.branch || "") + " → " + (g.base || ""))}</div>`
        + `<div class="projLine" id="ghLine">${esc(line)}</div>`
        + (g.error && GH_ERR[g.error] ? `<div class="small projLine" id="ghErr"><b>${esc(tr(GH_ERR[g.error]))}</b></div>` : "")
        + (left ? `<div class="small projLine" id="ghLeft">${esc(left)}</div>` : "")
        + `<div class="small projLine">${esc(tr("Ingen AI kan slå ihop. Det gör du: här, eller på GitHub."))} ${esc(tr("Kör repot program på en pull request (GitHub Actions), körs de på det som ligger på grenen."))}</div>`
        + `<div class="ghBtns">${url ? `<a id="ghPrLink" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(tr("Öppna pull request"))}</a>` : ""}`
        + (projCan(p, "github/fetch") ? `<button class="quiet tiny" id="ghFetchBtn" data-gh="fetch" data-proj-id="${id}">${esc(tr("Hämta senaste från {base}", { base: g.base || "main" }))}</button>` : "")
        + (g.left && g.left.friend && projCan(p, "github/push") ? `<button class="quiet tiny" id="ghPushBtn" data-gh="push" data-proj-id="${id}">${esc(tr(g.left.friend === 1 ? "Skicka också {name}s fil ({n})" : "Skicka också {name}s filer ({n})", { name: p.friend_name, n: g.left.friend }))}</button>` : "")
        + (projCan(p, "github/merge") && g.pr_state === "open" && ghMergeAsk !== p.id ? `<button class="quiet tiny" id="ghMergeBtn" data-gh="merge_ask" data-proj-id="${id}">${esc(tr("Slå ihop"))}</button>` : "")
        + (g.error === "signed_out" && !far && ghOffered() && !gh ? `<button class="quiet tiny" id="ghSignBtn" data-gh="signin">${esc(tr("Logga in på GitHub"))}</button>` : "")
        + `</div></div>`;
    }
    if (gh && (gh.on === p.id || (gh.on === "signin" && g))) html += `<div class="projSummary" id="ghPanel"><b>${GH_LOGO} ${esc(gh.s === "code" ? tr("Logga in på GitHub") : tr("Vilket repo?"))}</b>${ghPanelHtml()}</div>`;
    if (ghMergeAsk === p.id && g && g.pr && g.pr_state === "open" && projCan(p, "github/merge")) html += `<div class="levelAsk" id="ghMergeAsk"><span>${esc(tr("Slå ihop pull request #{n} till {base} i {repo}? Arbetet blir en del av repot. Det går inte att ångra härifrån.", { n: g.pr, base: g.base || "main", repo: g.repo || "" }))}</span><span><button data-gh="merge" data-proj-id="${id}" data-pr="${esc(g.pr)}">${esc(tr("Ja, slå ihop"))}</button> <button class="quiet" data-gh="merge_no">${esc(tr("Nej"))}</button></span></div>`;
    if (ghDropAsk === p.id && g) html += `<div class="levelAsk" id="ghDropAsk"><span>${esc(tr("Koppla bort {repo}? Grenen och pull requesten blir kvar på GitHub. Inget mer skickas dit.", { repo: g.repo || "" }))}</span><span><button class="danger" data-gh="drop" data-proj-id="${id}">${esc(tr("Ja, koppla bort"))}</button> <button class="quiet" data-gh="drop_no">${esc(tr("Nej"))}</button></span></div>`;
    return html;
  }
  async function ghPress(b, d) {
    if (gh) gh.shown = gh.folder; // what was typed is what is drawn from here on
    switch (d.gh) {
      case "connect": case "signin": {
        if (!ghOffered()) return;
        gh = { on: d.gh === "signin" ? "signin" : d.projId || "np", s: "pick", repos: null, install: "", repo: "", folder: "", shown: "" };
        if (state.github.signed_in && d.gh !== "signin") return ghRepos();
        gh.s = "code";
        const r = await ghCall("github/begin");
        if (!ghSay(r)) { gh = null; break; }
        ghWatch();
        break;
      }
      case "cancel": ghStop(); gh = null; await ghCall("github/cancel"); break;
      case "close": ghStop(); gh = null; break;
      case "repos": if (!gh) return; return ghRepos();
      case "repo": if (!gh) return; gh.repo = d.repo; break;
      case "done": {
        if (!gh || !gh.repo) return;
        if (!ghFolderOk(gh.folder)) return toast(tr("Gick inte: ") + tr("mappen går inte att använda"));
        if (gh.on === "np") { if (np) np.gh = { repo: gh.repo, folder: gh.folder.trim().replace(/^\/+|\/+$/g, "") }; gh = null; break; }
        const r = await ghCall("github/connect", { id: gh.on, repo: gh.repo, folder: gh.folder });
        if (!ghSay(r)) break;
        gh = null; toast(tr("GitHub kopplat"));
        break;
      }
      case "np_drop": if (np) np.gh = null; break;
      case "fetch": {
        b.disabled = true;
        const r = await ghCall("github/fetch", { id: d.projId });
        b.disabled = false;
        if (ghSay(r)) toast(r.taken ? tr(r.taken === 1 ? "{n} fil hämtad från GitHub" : "{n} filer hämtade från GitHub", { n: r.taken }) : tr("Inget nytt på GitHub"));
        break;
      }
      case "push": {
        b.disabled = true;
        const r = await ghCall("github/push", { id: d.projId });
        b.disabled = false;
        if (ghSay(r)) toast(tr("Skickat till GitHub"));
        break;
      }
      case "merge_ask": ghMergeAsk = d.projId; ghDropAsk = null; break;
      case "merge_no": ghMergeAsk = null; break;
      case "merge": {
        // the number is the one the question named: a newer pull request is never merged in its place
        ghMergeAsk = null;
        b.disabled = true;
        const r = await ghCall("github/merge", { id: d.projId, pr: Number(d.pr) });
        if (ghSay(r)) toast(tr("Pull request #{n} är sammanslagen", { n: d.pr }));
        break;
      }
      case "drop_ask": ghDropAsk = d.projId; ghMergeAsk = null; projMoreOpen = false; break;
      case "drop_no": ghDropAsk = null; break;
      case "drop": ghDropAsk = null; ghSay(await ghCall("github/disconnect", { id: d.projId })); break;
      default: return;
    }
    return ghRedraw();
  }
  document.addEventListener("input", (e) => { if (gh && e.target && e.target.id === "ghFolder") gh.folder = e.target.value; });
  // [Välj AI] (§4.4): the confirmed connections by the names the owner gave them, or Ingen AI.
  function projAiPickHtml(p) {
    const id = esc(p.id);
    const list = aiConfirmed();
    if (projAiWarn && projAiWarn.id === p.id) {
      const c = aiById(projAiWarn.conn);
      const fc = state.contacts.filter((x) => x.dap_id === projAiWarn.friend)[0];
      return `<div class="levelAsk" id="projAiWarn"><span>${esc(tr("{ai} arbetar redan i ett projekt med {name}. Samma AI kan bära text mellan projekten.", { ai: c ? c.name : "", name: fc ? fc.display_name : tr("en annan vän") }))}</span><span><button class="danger" data-proj="ai_pick" data-proj-id="${id}" data-conn="${esc(projAiWarn.conn)}" data-override="1">${esc(tr("Välj ändå"))}</button> <button class="quiet" data-proj="ai_close">${esc(tr("Avbryt"))}</button></span></div>`;
    }
    const cur = p.ai && p.ai.conn;
    return `<div class="projSummary" id="projAiPick"><b>${esc(tr("Välj AI"))}</b>`
      + list.map((c) => `<button class="frow${cur === c.id ? " on" : ""}" data-proj="ai_pick" data-proj-id="${id}" data-conn="${esc(c.id)}"><span class="fname">${esc(c.name)}</span><span class="small">${esc([c.vendor_label, tr("tillagd {date}", { date: aiDay(c.added_at) }), c.last_call_at ? tr("senast {when}", { when: aiWhen(c.last_call_at) }) : tr("inget anrop än")].join(" · "))}</span></button>`).join("")
      + `<button class="frow${cur ? "" : " on"}" data-proj="ai_pick" data-proj-id="${id}" data-conn=""><span class="fname">${esc(tr("Ingen AI"))}</span></button>`
      + (list.length ? "" : `<div class="small">${esc(tr("Ingen bekräftad AI än."))} <button class="quiet tiny" data-go="connect">${esc(tr("Koppla en AI"))}</button></div>`)
      + projAiDoorHtml(p)
      + `<button class="quiet tiny" data-proj="ai_close">${esc(tr("Stäng"))}</button></div>`;
  }
  // *Koppla en ny AI för det här projektet* (§1.2, per-project address): a code made with its own connect id.
  function projAiDoorHtml(p) {
    const door = state.ai && state.ai.door;
    if (!door || !door.available || !aiOwn(!!state.me.remote)) return "";
    if (door.code && door.code.project === p.id) return aiCodeHtml(door.code);
    return `<button class="quiet tiny" id="projAiCodeBtn" data-ai="code" data-proj-id="${esc(p.id)}">${esc(tr("Koppla en ny AI för det här projektet"))}</button>`;
  }
  // What the owner's AI gets, said as §4.4's second line: "Min Claude läser det och skickar det till Anthropic".
  function projAiSentence(p) {
    const a = p.ai;
    if (!a || !a.conn) return "";
    const c = aiById(a.conn);
    const co = c ? AI_COMPANY[c.vendor] : null;
    const mine = co ? tr("{ai} läser det och skickar det till {company}", { ai: a.name || "", company: co }) : tr("{ai} läser det och skickar det till sin AI-tjänst", { ai: a.name || "" });
    const theirs = p.friend_ai_label ? tr("{name}s {ai} på {name}s abonnemang", { name: p.friend_name, ai: p.friend_ai_label }) : tr("{name}s AI på {name}s abonnemang", { name: p.friend_name });
    return mine + (a.friend_has_ai ? " · " + theirs : "");
  }
  // A line of the reports under Mer (dap_projects.report_lines), in the screen's language: my own
  // count is DAP-Share's, the friend's their claim (§5.3, §7.2). The report text itself stays as written.
  const COUNT_RE = /^([\d ]+) verktygsanrop · ([\d ]+) tecken lästa · ([\d ]+) skrivna sedan förra rapporten$/;
  function projReportLine(p, line) {
    if (LANG !== "en") return line;
    const counts = (rest) => { const m = COUNT_RE.exec(rest); return m ? tr("{calls} verktygsanrop · {read} tecken lästa · {written} skrivna sedan förra rapporten", { calls: m[1], read: m[2], written: m[3] }) : rest; };
    if (line.indexOf("  DAP-Share räknade: ") === 0) return "  " + tr("DAP-Share räknade: {counts}", { counts: counts(line.slice(21)) });
    const claim = "  " + p.friend_name + " skriver att: ";
    if (line.indexOf(claim) === 0) return "  " + tr("{name} skriver att: {counts}", { name: p.friend_name, counts: counts(line.slice(claim.length)) });
    if (line.indexOf("Jag · ") === 0) return tr("Jag") + " · " + line.slice(6);
    return line;
  }
  // The cadence of the copied schedule, anchored to Start in this owner's time (§5.1).
  function projScheduleHtml(p) {
    const a = p.ai || {};
    const cont = p.report_every === "continuous";
    // Continuous: the AI is woken every hour and reports every 6 hours (§5.2); otherwise one run per report time.
    const word = tr(cont ? REPORT_WORD[1] : REPORT_WORD[p.report_every] || REPORT_WORD[24]);
    const every = word.charAt(0).toLowerCase() + word.slice(1); // inside a sentence
    const first = a.next_report_at ? projWhen(p, a.next_report_at) : "";
    const app = aiAppOf(a);
    // The steps by the connection's vendor and door (§5.1): a local door needs the computer awake and that app open.
    const step = a.door === "remote"
      ? tr("Gör en schemalagd uppgift i molnet i {app}: {every}, första gången {time}. Klistra in texten.", { app: app || tr("din AI-app"), every, time: first })
      : a.vendor === "codex" ? tr("Gör en automation i Codex: {every}, första gången {time}. Klistra in texten.", { every, time: first })
      : a.vendor === "claude-code" ? tr("Gör en schemalagd uppgift i Claude Code: {every}, första gången {time}. Klistra in texten.", { every, time: first })
      : a.vendor === "claude" ? tr("Gör en schemalagd uppgift i Claude-appen: {every}, första gången {time}. Klistra in texten.", { every, time: first })
      : tr("Gör en schemalagd uppgift i din AI-app: {every}, första gången {time}. Klistra in texten.", { every, time: first });
    const awake = a.door === "remote" ? "" : app ? tr("Rapporterna kräver att datorn är vaken och {app} öppen.", { app }) : tr("Rapporterna kräver att datorn är vaken och din AI-app öppen.");
    return `<div class="projSummary" id="projScheduleBox"><b>${esc(tr("Kopiera schemat"))}</b>`
      + (a.schedule ? `<pre class="projText" id="projScheduleText">${esc(a.schedule)}</pre>` : "")
      + `<div class="projLine" id="projScheduleStep">${esc(step)}</div>`
      + (cont ? `<div class="projLine small">${esc(tr("Kontinuerligt: din AI väcks varje timme och skriver en rapport var 6:e timme."))}</div>` : "")
      + (awake ? `<div class="projLine small">${esc(awake)}</div>` : "")
      + `<div class="projLine"><b>${esc(tr("Ge uppgiften bara DAP-Share-kopplingen, inga andra."))}</b> ${esc(tr("Ta bort Gmail, Drive och alla andra kopplingar ur uppgiften, så att bara DAP-Share är kvar."))}</div>`
      + (projCan(p, "projects/only_dap") ? `<label class="chk"><input type="checkbox" id="projOnlyDap" data-proj-only="${esc(p.id)}"${a.only_dap ? " checked" : ""}> ${esc(tr("Jag har bara DAP-Share i uppgiften"))}</label>` : "")
      + `</div>`;
  }
  // The lines of §5.1 and §5.3: is anything reaching DAP-Share, and is a report late. Never an alarm.
  function projHeardHtml(p) {
    const a = p.ai;
    if (!a) return "";
    const out = [];
    if (a.conn) out.push(a.last_heard ? tr("Din AI hördes senast {time}", { time: aiWhen(a.last_heard) }) : tr("Din AI har inte hörts av sedan start"));
    if (a.late && a.late.me) out.push(tr("Din rapport är sen (väntad {time})", { time: aiWhen(a.late.me) }));
    if (a.friend_off) out.push(tr("{name}s dator var av kl {time}", { name: p.friend_name, time: projTime(a.friend_off, null) }));
    if (a.late && a.late.friend) out.push(tr("{name}s rapport är sen (väntad {time})", { name: p.friend_name, time: aiWhen(a.late.friend) }));
    // §4.5: I changed the deadline and the friend has not: my AI works on with their side as it was.
    if (a.friend_until) out.push(tr("{name}s sida, fram till {date} ({name} har inte ändrat deadline)", { name: p.friend_name, date: projWhen(p, a.friend_until) }));
    if (a.friend_lets_in) out.push(a.friend_lets_in === "direkt" ? tr("{name}s sida släpper in dina ändringar: direkt", { name: p.friend_name })
      : tr("{name}s sida släpper in dina ändringar: efter {name}s ja ({n} väntar)", { name: p.friend_name, n: a.friend_waiting || 0 }));
    return out.length ? `<div id="projHeard">${out.map((l) => `<div class="small projLine">${esc(l)}</div>`).join("")}</div>` : "";
  }
  // The line above the files tile (§7.1): a thing that needs the owner, one line.
  function projAiLineHtml(p, far) {
    if (p.ai && p.ai.conn && ["stopped", "ended", "done"].indexOf(p.state) >= 0) {
      // §4.7: the waker outside DAP-Share still runs and costs; say so, and count the runs since.
      const app = aiAppOf(p.ai) || p.ai.vendor_label || "";
      return `<div class="projLine" id="projAiStop">${esc(tr("Ta bort den schemalagda uppgiften i {vendor} (den kostar annars lite varje gång den körs).", { vendor: app }))}`
        + (p.ai.woken_since_stop ? `<div class="small">${esc(tr("din AI har väckts {n} gånger sedan stopp", { n: p.ai.woken_since_stop }))}</div>` : "") + `</div>`;
    }
    if (!p.ai || ["started", "paused"].indexOf(p.state) < 0) return "";
    const id = esc(p.id);
    if (!p.ai.conn) {
      const away = far || state.me.lan;
      if (!away && !projCan(p, "projects/ai")) return "";
      const need = away ? esc(tr("Ingen AI än: välj på datorn"))
        : `${esc(tr("Ingen AI arbetar för dig än"))} <button class="quiet tiny" data-proj="ai_open" data-proj-id="${id}">${esc(tr("Välj AI"))}</button>`;
      return `<div class="${away ? "small projLine" : "projLine"}" id="projAiNeed">${need}</div>`;
    }
    let out = aiConfigHtml();
    // Wake my AI (SCREEN.md §2.12): the project runs and my AI has written nothing lately.
    if (p.state === "started" && p.working && !p.working.me && !p.ai.my_ai_done) {
      const app = aiAppOf(p.ai) || tr("din AI-app");
      out += `<div class="projSummary" id="projWake"><b>${esc(tr(p.working.me_at ? "Din AI har tystnat" : "Din AI har inte börjat"))}</b>`
        + (p.ai.schedule ? `<div class="projLine">${esc(tr("Klistra in det här i {app}, så börjar den nu:", { app }))}</div><pre class="projText" id="projWakeText">${esc(p.ai.schedule)}</pre><button id="projWakeCopy" data-proj="wake" data-proj-id="${id}">${esc(tr("Kopiera texten"))}</button> <button class="quiet" data-proj="schedule" data-proj-id="${id}">${esc(tr("Låt den arbeta av sig själv"))}</button>`
          : `<div class="projLine">${esc(tr("Öppna {app} och be din AI arbeta i projektet. Texten att klistra in finns på datorn.", { app }))}</div>`)
        + `</div>`;
    }
    if (!p.ai.only_dap) out += `<div class="projLine" id="projAiLeft">${esc(tr("1 sak kvar för din AI"))} <button class="quiet tiny" data-proj="schedule" data-proj-id="${id}">${esc(tr("Kopiera schemat"))}</button></div>`;
    // §5.2: my AI said done and the friend's works on: the scheduled task still wakes mine (the owner may pause or delete it)
    if (p.ai.my_ai_done) out += `<div class="projLine small" id="projAiDone">${esc(tr("Din AI är klar. {name}s AI arbetar vidare.", { name: p.friend_name }))}</div>`;
    return out;
  }
  // An AI's BRIEF proposal (§3.7, §4.6): on the project page and the soft line, never the home button.
  function projProposalHtml(p) {
    const bp = p.brief_proposal;
    if (!bp || ["started", "paused"].indexOf(p.state) < 0) return "";
    const id = esc(p.id);
    return `<div class="projSummary" id="projProposalBox"><b>${esc(tr("Din AI föreslår en ny BRIEF"))}</b><pre class="projText">${esc(bp.text || "")}</pre>`
      + (projCan(p, "projects/brief_answer") ? `<div class="projBtns"><button data-proj="brief_answer" data-proj-id="${id}" data-yes="1">${esc(tr("Föreslå för {name}", { name: p.friend_name }))}</button> <button class="quiet" data-proj="brief_answer" data-proj-id="${id}" data-yes="0">${esc(tr("Nej"))}</button></div>` : "")
      + `</div>`;
  }
  // The soft line's project parts (§5.3, §7.1): "Bokförslag: Dons rapport 14:00 · slutar i morgon".
  function projSoftParts() {
    const out = [];
    const day = (iso) => { const t = Date.parse(iso); return isNaN(t) ? null : new Date(t).toDateString(); };
    const today = new Date().toDateString(), tomorrow = new Date(Date.now() + 86400000).toDateString();
    projects().forEach((p) => {
      const a = p.ai || {};
      // §4.1: ended, done or stopped, and the AI company's schedule still wakes the AI for nothing.
      // Only while the task still wakes it: once the owner deleted it, no wake comes and the part goes.
      if (["stopped", "ended", "done"].indexOf(p.state) >= 0 && a.conn && a.woken_since_stop && a.woken_recent) {
        const app = aiAppOf(a) || a.vendor_label || "";
        out.push(`<button data-proj="go" data-proj-id="${esc(p.id)}">${esc(p.name)}: ${esc(tr("ta bort den schemalagda uppgiften i {vendor} (väckt {n} gånger sedan stopp)", { vendor: app, n: a.woken_since_stop }))}</button>`);
        return;
      }
      if (["started", "paused"].indexOf(p.state) < 0) return;
      const parts = [];
      if (a.late && a.late.me) parts.push(tr("din rapport är sen"));
      if (a.late && a.late.friend) parts.push(tr("{name}s rapport är sen", { name: p.friend_name }));
      else if (a.friend_last_report && day(a.friend_last_report) === today) parts.push(tr("{name}s rapport {time}", { name: p.friend_name, time: projTime(a.friend_last_report, null) }));
      const end = day(p.my_deadline || p.deadline);
      if (end === today) parts.push(tr("slutar i dag"));
      else if (end === tomorrow) parts.push(tr("slutar i morgon"));
      if (p.brief_proposal) parts.push(tr("din AI föreslår en ny BRIEF"));
      // a change round changed the report time: the AI company's task still runs on the old one (§5.1)
      if (a.conn && a.schedule_changed) parts.push(tr("ny rapporttid: ändra den schemalagda uppgiften"));
      if (a.my_ai_done) parts.push(tr("din AI är klar"));
      if (parts.length) out.push(`<button data-proj="go" data-proj-id="${esc(p.id)}">${esc(p.name)}: ${parts.map((x) => esc(x)).join(" · ")}</button>`);
    });
    return out;
  }
  // Home's white button after a Start that named no AI, on a computer that has a confirmed one (§4.4).
  const projNeedsAi = (far) => (aiOwn(far) && aiConfirmed().length ? projects().filter((p) => p.ai && !p.ai.conn && p.state === "started" && projCan(p, "projects/ai") && !aiNone[p.id])[0] : null);

  // ---- Settings (docs/SCREEN.md §7): the value of each row, and the standing yes per friend ----
  function renderSettings(far) {
    const adv = state.advisor, comp = far ? undefined : state.me.computer;
    $("rowAdvisor").hidden = !adv;
    if (adv) $("advisorVal").textContent = levelWord(adv) + (!adv.off && adv.read_library !== false ? " · " + tr("läser biblioteket") : "");
    $("rowLikes").hidden = state.me.interests === undefined;
    const dir = state.me.directory;
    const friends = state.contacts.filter((c) => c.lane === "friend");
    const allow = [];
    if (dir && dir.listed) allow.push(tr("hitta dig"));
    if (state.me.live_folder) allow.push(tr("se mappen"));
    if (friends.some((c) => c.receive_without_button)) allow.push(tr("rakt in"));
    if (friends.some((c) => hasLevel(c) && levelNow(c) === 3)) allow.push(tr("nivå 3"));
    $("allowVal").textContent = allow.join(" · ");
    renderAi(far); // Koppla en AI (docs/AGENTS.md §7.1): the row, its page and the AI connections
    $("rowComputer").hidden = far;
    const cv = [];
    if (comp && comp.keep_awake && comp.keep_awake.on) cv.push(tr("vaken"));
    if (comp && comp.start_at_login && comp.start_at_login.on) cv.push(tr("startar vid inloggning"));
    $("computerVal").textContent = cv.join(" · ");
    $("aboutVal").textContent = LANG === "en" ? "English" : "Svenska";
    renderCloud(far);
    // Every friend's level (docs/AGENTS.md §7.1, *Vänner får*); a press opens the friend's page, where it is set.
    $("allowHead").textContent = tr(friends.some(hasLevel) ? "Vad som går rakt in" : "Gröna filer som går rakt in");
    $("allowWhy").textContent = tr(friends.some(hasLevel) ? "Nivå per vän. Inget som kommer in startas någonsin." : "Bara filer granskningen fann rena, aldrig program. Gula och röda väntar alltid på ditt tryck.");
    setHtml($("allowFriends"), friends.map((c) => {
      if (hasLevel(c)) return `<button class="frow" data-person="${esc(c.dap_id)}"><span class="fname">${esc(c.display_name)}</span><span class="small">${esc(tr(LEVEL_NAME[c.level]))}${c.paused ? " · " + esc(tr(c.level === 3 ? "Pausad: något var fel" : "Pausad: något {colour} kom", { colour: tr(c.paused.colour === "red" ? "rött" : "gult") })) : ""}</span></button>`;
      const on = !!c.receive_without_button;
      return `<div class="srow"><span>${esc(c.display_name)}${c.paused ? `<span class="small why">${esc(tr("Pausad: något {colour} kom", { colour: tr(c.paused.colour === "red" ? "rött" : "gult") }))}</span>` : ""}</span><span class="sset"><span class="badge${on ? "" : " off"}">${esc(tr(on ? "på" : "av"))}</span> <button class="quiet tiny" data-direction="${esc(c.dap_id)}" data-on="${on ? "0" : "1"}"${far && !(state && state.me.owner_page) && !on ? " disabled" : ""}>${esc(tr(on ? "Stäng av" : "Slå på"))}</button></span></div>`;
    }).join("") || `<div class="empty">${esc(tr("Inga vänner än."))}</div>`);
  }

  // ---- The cloud (docs/CLOUD.md §9.6): one row under Settings and its page. `d` is me.deputy, which
  // the agent gives only to the computer's own screen; a remote and a lan screen have neither. ----
  const cloudNeedsYou = (d) => !!(d.other_install || d.removed_changes > 0 || (d.shut && d.shut.length));
  // Why a decision from a phone was not done (docs/CLOUD.md §10.9): its word, in the owner's words.
  const DECISION_WHY = { conflict: "någon annan enhet bestämde annat", gone: "finns inte längre", card: "telefonen är inte kvar i molnet", shut: "den var utestängd", colour: "datorn såg en annan färg", kind: "inte ett beslut" };
  let lockShown = null;    // a lock code just made: shown once, on this page, until it is left
  const cloudPercent = (s) => Math.min(100, Math.floor((s.done / Math.max(1, s.total)) * 100));
  // An amount of bytes as the page says it: "1,4 GB" in Swedish, "1.4 GB" in English.
  const cloudSize = (n) => {
    const units = [[1073741824, "GB"], [1048576, "MB"], [1024, "kB"]];
    for (let i = 0; i < units.length; i++) if (n >= units[i][0]) return (n / units[i][0]).toLocaleString(LOCALE, { maximumFractionDigits: 1 }) + " " + units[i][1];
    return n + " B";
  };
  // A day as the page says it: "14 dec" / "14 Dec".
  const cloudDay = (iso) => { const t = Date.parse(iso); return isNaN(t) ? "" : new Date(t).toLocaleDateString(LOCALE, { day: "numeric", month: "short" }).replace(/\.$/, ""); };
  let cloudOpen = {};      // the lists on the cloud page the owner opened: "only", "dropped", "removed"
  function renderCloud(far) {
    const d = far ? undefined : state.me.deputy;
    $("cloudRow").hidden = !d;
    if (!d) { setHtml($("cloudLines"), ""); if (view === "cloud") go("settings"); return; }
    const n = (x) => (typeof x === "number" && x > 0 ? x : 0);
    $("cloudVal").textContent = !d.on && !d.relay_has ? tr("inget moln här")
      : !d.on ? tr("av")
      : cloudNeedsYou(d) ? tr("behöver dig")
      : !d.deputy ? tr(d.invite === 429 ? "väntar på plats" : d.invite ? "väntar på inbjudan" : "görs")
      : d.full ? tr("fullt")
      : d.sending ? tr("skickar {p} %", { p: cloudPercent(d.sending) })
      : n(d.waiting) ? tr(n(d.waiting) === 1 ? "{n} ändring på väg" : "{n} ändringar på väg", { n: n(d.waiting) })
      : tr("på");
    // The switch: there to turn on where the relay has a cloud; the red button at the end turns it off.
    $("cloudSwitch").hidden = !d.on && !d.relay_has;
    $("cloudBadge").textContent = tr(d.on ? "på" : "av");
    $("cloudBadge").className = "badge" + (d.on ? "" : " off");
    $("cloudOnBtn").hidden = d.on || !d.relay_has;
    $("cloudOffBtn").hidden = !d.on;
    const lines = [];
    const line = (html) => lines.push(`<div class="srow cloudLine"><span>${html}</span></div>`);
    const list = (key, head, rows) => lines.push(`<button class="fold${cloudOpen[key] ? " open" : ""}" data-cloud-list="${key}">${head}</button>` + (cloudOpen[key] ? `<div class="foldBody">${rows}</div>` : ""));
    if (d.sending && d.sending.eta === null) line(esc(tr("Det här skickas: {size}. Hur lång tid det tar visas när det har börjat.", { size: cloudSize(d.sending.total) })));
    if (d.sending && d.sending.eta !== null) line(esc(tr("Skickar {p} % · cirka {m} min kvar", { p: cloudPercent(d.sending), m: Math.max(1, Math.ceil(d.sending.eta / 60)) })));
    if (d.on && n(d.only_here)) list("only", esc(tr("{size} finns bara på datorn", { size: cloudSize(d.only_here) })),
      (d.only_here_files || []).map((f) => `<div class="srow"><span>${esc(f.name)}</span><span class="small">${esc(cloudSize(f.size))}</span></div>`).join(""));
    // No deputy yet (the service said no, or has not answered): nothing is said that is not so.
    if (d.on && !d.deputy) line(esc(tr(d.invite === 429 ? "Du är inbjuden, men molnet tar inte in fler just nu. Datorn frågar igen av sig själv."
      : d.invite ? "Molnet behöver en inbjudan: en vän som redan har molnet. Datorn frågar igen av sig själv."
      : d.error ? "Molnet kunde inte göras än; försöker igen." : "Molnet görs.")));
    if (d.on && d.deputy && d.until) line(esc(tr("Vänner ser din mapp till {date}", { date: cloudDay(d.until) })));
    if (d.on && n(d.old_friends)) line(esc(tr(n(d.old_friends) === 1 ? "1 vän har en äldre DAP-Share och ser inget när datorn är av" : "{n} vänner har en äldre DAP-Share och ser inget när datorn är av", { n: n(d.old_friends) })));
    if (n(d.waiting)) line(esc(tr(n(d.waiting) === 1 ? "1 ändring på väg till molnet" : "{n} ändringar på väg till molnet", { n: n(d.waiting) })));
    if (d.on && d.full) line(esc(tr("Molnet är fullt. Det som inte får plats finns bara på datorn.")));
    if (d.on && typeof d.clock_off === "number") line(esc(tr("Datorns klocka skiljer sig från molnets med {m} min. Inget stoppas; kontrollera tiden i Systeminställningar.", { m: Math.max(1, Math.round(Math.abs(d.clock_off) / 60)) })));
    if (d.clock_ahead_until) line(esc(tr("Datorns klocka gick fel; vännerna tar emot igen {date}.", { date: cloudDay(d.clock_ahead_until) })));
    // A take-over from a phone's recovery code (docs/CLOUD.md §11.6): until the phone is the computer's device, and then once.
    if (d.from_phone === "waiting" || d.from_phone === "done") {
      const waits = d.from_phone === "waiting";
      lines.push(`<div class="srow${waits ? " cloudLine" : ""}" id="cloudFromPhone"><span>${esc(waits ? tr("Väntar på telefonen") : tr("Klart"))}<span class="small why">${esc(waits ? tr("Koppla telefonen till datorn: Anslut en telefon, skanna koden inne i DAP-Share på telefonen, och svara Ja på frågan om den ska fungera även när datorn är av.") : tr("Datorn har tagit över din DAP-Share från telefonen. Telefonen är nu en enhet till datorn."))}</span></span></div>`);
    }
    // A phone of this computer's took over while it was gone (docs/CLOUD.md §11.8): removed here, said for 30 days.
    if (d.carried_on) lines.push(`<div class="srow cloudLine" id="cloudCarriedOn"><span>${esc(tr("{name} fortsatte med en egen adress medan datorn var borta ({date}). Den är borttagen som enhet här och tar inte över igen. Vänner som godtog den nya adressen ser den där.", { name: or(d.carried_on.name, tr("Telefon")), date: cloudDay(d.carried_on.at) }))}</span></div>`);
    if (d.on && d.other_install) lines.push(`<div class="srow cloudLine"><span>${esc(tr("DAP-Share används nu på en annan dator med samma nyckel."))}</span><button data-cloud-again="1">${esc(tr("Använd den här igen"))}</button></div>`);
    if (d.removal) {
      line(esc(tr("Telefonen är borttagen här och i molnet. {a} av {b} vänner vet det; de andra litar på den till {date}.", { a: n(d.removal.known), b: n(d.removal.friends), date: cloudDay(d.removal.until) })));
      lines.push(`<button class="quiet full" data-cloud-reseal="1">${esc(tr("Försegla allt igen (cirka {m} min)", { m: Math.max(1, n(d.reseal_minutes)) }))}</button>`);
    }
    // Devices shut out (docs/CLOUD.md §10.11): one the computer can check with its three answers,
    // one only the server lists with its two.
    (d.shut || []).forEach((x) => {
      const by = x.by === "lock" ? tr("låskoden") : x.by === "owner" ? tr("datorn") : or(x.by_name, tr("Telefon"));
      if (x.signed) {
        line(esc(tr("{name} stängdes ute av {by} {date}.", { name: x.name, by, date: cloudDay(x.at) })));
        if (n(x.decided) || n(x.changed)) line(esc(tr("{name} bestämde {a} saker och ändrade {b} filer innan den stängdes ute.", { name: x.name, a: n(x.decided), b: n(x.changed) })));
        lines.push(`<div class="srow cloudLine"><span><button class="quiet tiny" data-cloud-unshut="${esc(x.key)}" data-keep="1">${esc(tr("Släpp in igen och gör det"))}</button> <button class="quiet tiny" data-cloud-unshut="${esc(x.key)}" data-keep="0">${esc(tr("Släpp in igen men gör det inte"))}</button> <button class="quiet tiny" data-cloud-remove="${esc(x.dap_id)}">${esc(tr("Ta bort telefonen"))}</button></span></div>`);
      } else {
        lines.push(`<div class="srow cloudLine"><span>${esc(tr("Servern säger att {name} är utestängd", { name: x.name }))}</span><span><button class="quiet tiny" data-cloud-unshut="${esc(x.key)}" data-keep="1">${esc(tr("Släpp in igen"))}</button> <button class="quiet tiny" data-cloud-shut="${esc(x.key)}">${esc(tr("Stäng ute på datorn också"))}</button></span></div>`);
      }
    });
    if ((d.refused_items || []).length) list("refused", esc(tr(d.refused_items.length === 1 ? "1 beslut från telefonen gjordes inte" : "{n} beslut från telefonen gjordes inte", { n: d.refused_items.length })),
      d.refused_items.map((r) => `<div class="srow"><span>${esc(or(r.name, ""))} · ${esc(decisionKind(r.kind))} <span class="small">(${esc(tr(DECISION_WHY[r.word] || "inte ett beslut"))})</span></span></div>`).join(""));
    if ((d.added_items || []).length) list("added", esc(tr(d.added_items.length === 1 ? "1 fil från telefonen lades i mappen" : "{n} filer från telefonen lades i mappen", { n: d.added_items.length })),
      d.added_items.map((f) => `<div class="srow"><span>${esc(or(f.name, ""))}</span></div>`).join(""));
    // A phone the owner made a device whose keys would break the card (docs/CLOUD.md §10.2): named here and on its row.
    (d.left_off || []).forEach((x) => line(esc(tr("{name} kunde inte läggas till: koppla den igen", { name: or(x.name, tr("Telefon")) }))));
    (d.unopened_items || []).forEach((f) => lines.push(`<div class="srow cloudLine"><span>${esc(tr("{name} från telefonen gick inte att öppna", { name: or(f.name, "") }))}</span><button class="quiet tiny" data-cloud-keep="${esc(f.id)}" data-keep="0">${esc(tr("Ta bort"))}</button></div>`));
    if (n(d.removed_changes)) list("removed", esc(tr(n(d.removed_changes) === 1 ? "1 ändring från en borttagen telefon" : "{n} ändringar från en borttagen telefon", { n: n(d.removed_changes) })),
      (d.removed_items || []).map((c) => `<div class="srow"><span>${esc(or(c.name, ""))}</span><span><button class="quiet tiny" data-cloud-keep="${esc(c.id)}" data-keep="1">${esc(tr("Behåll"))}</button> <button class="quiet tiny" data-cloud-keep="${esc(c.id)}" data-keep="0">${esc(tr("Ångra"))}</button></span></div>`).join(""));
    if (n(d.dropped)) list("dropped", esc(tr("Borttaget i molnet de senaste 7 dagarna: {n}", { n: n(d.dropped) })),
      (d.dropped_items || []).map((x) => `<div class="srow"><span class="small">${esc(cloudSize(n(x.bytes)))} · ${esc(cloudDay(x.at))}</span><button class="quiet tiny" data-cloud-undrop="${esc(x.slot)}">${esc(tr("Ta tillbaka"))}</button></div>`).join(""));
    if (d.dropped_early) line(esc(tr("Det äldsta borttagna raderades tidigare, för att platsen tog slut.")));
    if (d.on && d.deputy && d.remade) line(esc(tr("Molnet hade raderats efter 180 dagar utan kontakt. Ett nytt är gjort och allt skickas igen.")));
    // The lock code (docs/CLOUD.md §10.11), for an owner whose phone works when the computer is off.
    const devicePhones = ((state.me.remote_control || {}).phones || []).some((p) => p.device === true);
    if (d.on && d.deputy && (devicePhones || d.lock)) {
      lines.push(`<div class="srow cloudLine"><span>${esc(tr("Låskod"))}</span>${d.lock ? `<button class="quiet tiny" data-cloud-lock="0">${esc(tr("Ta tillbaka låskoden"))}</button>` : `<button class="quiet tiny" data-cloud-lock="1">${esc(tr("Gör en låskod"))}</button>`}</div>`);
      line(`<span class="small">${esc(tr("Den som hittar koden kan stänga ute dina telefoner ur molnet tills du är hemma, inget mer. Vännerna ser din mapp som de senast såg den tills datorn är på."))}</span>`);
      if (lockShown) lines.push(`<div class="srow cloudLine"><span><span class="small">${esc(tr("Koden visas bara nu. Skriv ut den eller skriv av den."))}</span><br><code id="lockText">${esc(lockShown)}</code><br><canvas id="lockQr" class="qr"></canvas></span></div>`);
    }
    // docs/CLOUD.md §11.12, 1.2: friend requests left in the cloud while the computer is off (on by default).
    if (d.on && d.deputy && d.strangers_here) lines.push(`<div class="srow cloudLine" id="cloudStrangers"><span>${esc(tr("Vänförfrågningar när allt är av"))}<span class="small why">${esc(tr("Den som vill bli din vän kan lämna en förfrågan i molnet när datorn är av. För att försegla den visas ditt kort: nycklarna och när det senast förnyades."))}</span></span><span class="sset"><span class="badge${d.strangers ? "" : " off"}">${esc(tr(d.strangers ? "på" : "av"))}</span> <button class="quiet tiny" data-cloud-strangers="${d.strangers ? "0" : "1"}">${esc(tr(d.strangers ? "Stäng av" : "Slå på"))}</button></span></div>`);
    if (!d.relay_has) line(esc(tr("Den här reläservern har inget moln.")));
    setHtml($("cloudLines"), lines.join(""));
    if (lockShown && $("lockQr")) { try { drawQr(lockShown, $("lockQr")); } catch (e) { /* the text is there */ } }
  }

  // ---- The inbox and the journal as one table (docs/SCREEN.md §7): what came in with its report, what went out today ----
  function renderJournal() {
    const friendIds = {}; state.contacts.forEach((c) => { if (c.lane === "friend") friendIds[c.dap_id] = true; });
    const jrows = state.journal || [];
    const rows = [];
    state.inbox.forEach((d) => {
      if (d.status === "discarded") return;
      const j = jrows.filter((x) => x.time === d.received_at && x.dap_id === d.sender.dap_id)[0] || {};
      const by = d.status === "released" ? or(d.released_by, j.by) : null;
      // Let in unseen at level 3 (docs/AGENTS.md §2.3): the colour is shown and stopped nothing; the file is marked (choice AE).
      const unseen = by === "level3" || by === "project";
      const straight = by === "standing_yes" || unseen;
      const findings = or(d.report.findings, []);
      const words = [].concat(findings, or(d.report.notes, [])).map((x) => esc(trServer(x))).join("<br>");
      const colourWord = tr(d.report.colour === "red" ? "röd" : d.report.colour === "yellow" ? "gul" : "grön");
      const level3 = by === "project" ? tr("Rakt in i ett projekt") : tr("Rakt in på nivå 3") + " · " + colourWord + (d.report.colour !== "green" && findings.length ? ": " + trServer(findings[0]) : "");
      const status = d.status === "held" ? tr("väntar") : d.status === "released" ? (unseen ? level3 + " · " + tr("kom in utan att du såg den") : straight ? tr("gick rakt in") : tr("i hubben ({f})", { f: d.released_to })) : d.status;
      rows.push({ time: d.received_at, colour: d.report.colour, file: d.item.filename, who: or(d.sender.display_name, d.sender.dap_id), what: esc(trServer(d.report.what)) + (words ? "<br>" + words : ""),
        status: status + (j.paused ? " · " + tr("pausade det gröna flödet") : ""), kind: "received", friend: d.lane === "friend", straight, unseen });
    });
    ((state.today && state.today.lines) || []).forEach((l) => {
      if (l.kind !== "picked" && l.kind !== "out") return;
      rows.push({ time: l.time, colour: "", file: or(l.filename, ""), who: or(l.display_name, l.dap_id), what: esc(tr(l.kind === "picked" ? "vald av din agent" : "delning ute")), status: "", kind: "sent", friend: !!friendIds[l.dap_id], straight: false });
    });
    // What waits to reach a friend whose computer is off, and what did not arrive before its share ended (docs/CLOUD.md §7).
    (state.left || []).forEach((l) => {
      if (l.status !== "waiting" && l.status !== "not_arrived") return;
      rows.push({ time: l.time, colour: "", file: or(l.filename, ""), who: or(l.display_name, l.dap_id), what: esc(tr("delning ute")),
        status: l.status === "waiting" ? tr("Väntar på att nå {name}", { name: or(l.display_name, l.dap_id) }) : tr("Kom inte fram innan det tog slut"), kind: "sent", friend: !!friendIds[l.dap_id], straight: false });
    });
    // What the owner's AI wrote in a project (docs/AGENTS.md §4.3): "skrivet av Dons AI (Claude)".
    ((state.ai && state.ai.writes) || []).forEach((w) => {
      const pr = projects().filter((x) => x.id === w.project)[0];
      rows.push({ time: w.time, colour: "", file: or(w.path, w.tool), who: pr ? pr.name : "", what: esc(tr("skrivet av {name}s AI ({ai})", { name: state.me.display_name, ai: w.vendor_label || "" })),
        status: "", kind: "sent", friend: true, straight: false, ai: true });
    });
    rows.sort((a, b) => (a.time < b.time ? 1 : a.time > b.time ? -1 : 0));
    const f = journalFilter;
    // *Rakt in (nivå 3)* shows only while there is something for it, or while a friend is at level 3.
    $("journalLevel3").hidden = !(rows.some((r) => r.unseen) || anyLevel3() || f === "level3");
    const shown = rows.filter((r) => f === "all" || (f === "received" && r.kind === "received") || (f === "sent" && r.kind === "sent") || (f === "friends" && r.friend) || (f === "straight_in" && r.straight) || (f === "level3" && r.unseen)).slice(0, 50);
    [].forEach.call(document.querySelectorAll("#journalFilter button"), (b) => { b.className = "quiet" + (b.getAttribute("data-filter") === f ? " on" : ""); });
    setHtml($("inbox"), shown.map((r) => `<tr><td>${r.colour ? `<span class="dot ${esc(r.colour)}"></span>` : ""}</td><td class="small">${esc(when(r.time))}</td><td>${esc(r.file)}</td><td>${esc(r.who)}</td><td class="small">${r.what}</td><td class="small">${esc(r.status)}</td></tr>`).join("") || '<tr><td colspan="6" class="empty">' + esc(tr("Tomt.")) + "</td></tr>");
  }

  // The state is asked for and the whole screen drawn from it. With `stale` the screen is drawn
  // again from the state already here (a press that changes only the screen), without asking the agent.
  async function refresh(stale) {
    if (!stale) {
      const at = Date.now();
      let now;
      try { now = await api("GET", "state"); } catch { return; }
      if (!now || !now.me) return; // not an answer about the agent (a refusal, or a line that is not up yet)
      state = now;
      stateAsked = at;
    }
    if (!state) return;
    const asked = stateAsked;
    // The owner's phone as a remote: the agent says so (me.remote). What a remote may not do
    // (docs/REMOTE.md §4) is not offered there, and where one is stays in view.
    const far = !!state.me.remote;
    // The owner's phone as a device (docs/CLOUD.md §10.12): the computer does not answer, and the page
    // answers from the cloud. Nothing is offered that the page would answer "bara när datorn är på".
    const dev = far && !!state.me.device;
    const ownerPg = !!state.me.owner_page; // an owner with only a phone (docs/CLOUD.md §11): this phone is the owner, no remote of anything
    $("remoteHere").hidden = !far;
    $("remoteNote").hidden = !far;
    if (ownerPg) { $("remoteHere").hidden = true; $("remoteNote").hidden = true; }
    if (far) {
      $("remoteHere").textContent = tr(dev ? "Från din telefon, via molnet" : "Från din telefon");
      $("remoteNoteText").textContent = tr("Det här är din telefon som fjärrkontroll för {name}. Inställningarna ändrar du på datorn: AI-agenten, det du gillar, vem som hittar dig, vad dina vänner ser, telefonerna och att stänga av.", { name: state.me.display_name });
    }
    renderRemote(far ? undefined : state.me.remote_control, asked);
    $("who").textContent = state.me.display_name;
    $("myId").textContent = state.me.dap_id;
    $("openFolderBtn").disabled = !state.me.can_open_folder;
    // The three folders (docs/SCREEN.md §1): a button only where this screen can open that folder. On
    // the computer's own screen and a lan screen: where the state names the folder and the computer
    // can show it. On a remote: where the page around the screen has its own way and the state names
    // the folder (an agent started without a library has none to look in). Otherwise (the Node
    // agent, which opens no folders) none, and then the bar is not there either.
    const opens = far ? { share: !!(FOLDER && state.me.folder), received: !!(FOLDER && state.me.received), library: !!(FOLDER && state.me.library) }
      : { share: !!(state.me.folder && state.me.can_open_folder), received: !!(state.me.received && state.me.can_open), library: !!(state.me.library && state.me.can_open) };
    [].forEach.call(document.querySelectorAll("#folderBar button"), (b) => { b.hidden = !opens[b.getAttribute("data-folder")]; });
    $("folderBar").hidden = !(opens.share || opens.received || opens.library);
    if (opens.share) $("openFolderBtn").hidden = true; // the Shared folder is one press away everywhere
    $("quitBtn").hidden = !state.me.can_quit;
    $("quitRow").hidden = far;
    // The two settings of the computer itself: only the computer's own screen is told of them
    // (me.computer), and each is shown only where it can work.
    const comp = far ? undefined : state.me.computer;
    const awake = comp && comp.keep_awake, login = comp && comp.start_at_login;
    $("awakeRow").hidden = !(awake && awake.available);
    if (awake) {
      $("awakeBadge").textContent = tr(awake.on ? "på" : "av");
      $("awakeBadge").className = "badge" + (awake.on ? "" : " off");
      $("awakeBtn").textContent = tr(awake.on ? "Stäng av" : "Slå på");
    }
    $("loginRow").hidden = !(login && (login.available || login.translocated || login.on));
    if (login) {
      $("loginBadge").textContent = tr(login.on ? "på" : "av");
      $("loginBadge").className = "badge" + (login.on ? "" : " off");
      $("loginBtn").textContent = tr(login.on ? "Stäng av" : "Slå på");
      $("loginBtn").hidden = !(login.available || login.on);  // what is on can always be turned off
      $("loginWhy").textContent = tr(!login.available && login.on ? "En äldre plats öppnas fortfarande när du loggar in. Stäng av här. Slå sedan på igen från appen där den ligger nu, om du vill."
        : !login.available ? "Går inte att slå på härifrån: macOS kör appen från en tillfällig plats. Dra DAP-Share till Program i Finder och öppna den därifrån."
        : login.elsewhere ? "Den pekar på en plats där appen inte ligger nu, så DAP-Share startar inte vid inloggning. Stäng av och slå på igen."
        : "Gäller från nästa gång du loggar in. Den startar tyst, utan att öppna skärmen. Den pekar på där appen ligger nu: flyttar du appen, stäng av och slå på igen.");
    }
    $("interestsCard").hidden = state.me.interests === undefined; // an agent that keeps no card (the Node agent) shows none
    if (state.me.interests !== undefined && (far || (document.activeElement !== $("interestsIn") && !$("interestsIn").dataset.dirty))) $("interestsIn").value = state.me.interests || "";
    $("interestsIn").readOnly = far; // the owner's card is one of the settings: shown on a remote, changed on the computer
    $("interestsBtn").hidden = far;
    $("interestsHint").textContent = far ? tr("Det här ändrar du på datorn.") : "";
    $("libraryHint").textContent = state.me.library ? tr("Lägg här det du gärna ger bort. Din AI-agent väljer härifrån åt dina vänner: {p}", { p: state.me.library.split(/[\\/]/).slice(-2).join("/") }) : "";
    $("libraryBtn").hidden = !state.me.library;
    $("libraryBtn").disabled = !(state.me.can_open && state.me.library);
    $("receivedBtn").disabled = !(state.me.can_open && state.me.received);
    if (state.me.received) { $("receivedHint").textContent = state.me.received.split(/[\\/]/).slice(-2).join("/"); $("receivedHint").title = state.me.received; }
    $("me").textContent = tr("på det här nätverket: {a}", { a: state.me.endpoint.host + ":" + state.me.endpoint.port });
    $("relayBadge").textContent = tr(state.me.relay ? (state.me.relay_status === "registered" ? "online" : "ansluter …") : "bara det här nätverket");
    $("relayBadge").title = state.me.relay ? state.me.relay.relay.host + ":" + state.me.relay.relay.port + " (" + state.me.relay_status + ")" : tr("inget relä: möten över internet går inte");
    $("relayBadge").className = "badge" + (state.me.relay_status === "registered" ? "" : " off");
    // The owner's own relay is the likely one for a meeting too: fill it in once, so only the other's id is left to type.
    if (state.me.relay && !relayFilled) { relayFilled = true; if (!$("relayIn").value) $("relayIn").value = state.me.relay.relay.host + ":" + state.me.relay.relay.port; }
    $("mdnsBadge").textContent = tr(state.me.discovery ? "syns på nätverket" : "syns inte på nätverket");
    $("mdnsBadge").title = tr(state.me.discovery ? "mDNS: andra agenter på samma nätverk ser den här" : "mDNS: andra agenter på samma nätverk ser inte den här");
    $("mdnsBadge").className = "badge" + (state.me.discovery ? "" : " off");
    $("codeWhy").textContent = tr(ownerPg ? "Den andra skannar koden medan den här sidan är öppen. Den gäller en gång, i fem minuter, och mötet går genom reläet." : far ? "Koden är datorns adress. Den andra skannar den, och mötet går genom reläet." : "Den andra personen skannar koden i rummet. Den gäller en gång, i fem minuter, och bevisar att ni verkligen träffades.");
    // ---- being found (the directory on the relay) and friends seeing the share folder: each asked
    // once, on the computer, and changed under Settings. An agent that does not have them (the Node
    // agent) says nothing about them, and nothing is shown. ----
    const dir = state.me.directory;
    const mayList = !!(dir && dir.available);
    $("findCard").hidden = !dir;
    const askList = mayList && dir.listed === null && (!far || ownerPg); // on a remote the two questions are not asked: they are answered on the computer
    $("listAsk").innerHTML = askList ? questionList() : "";
    if (dir) {
      $("findHint").innerHTML = esc(tr(mayList ? "Sök bland dem som valt att synas. Skicka en vänförfrågan; när den andra säger ja ser ni varandras delningsmappar." : "Katalogen finns inte på det här reläet än. Du kan fortfarande lägga till en vän med en kod eller när ni möts.")) + ` <a href="${esc(PRIVACY)}" target="_blank" rel="noopener">${esc(tr("Vad som visas och sparas"))}</a>`;
      $("listedRow").hidden = !mayList;
      $("findIn").disabled = $("findBtn").disabled = !mayList;
      $("listedBadge").textContent = tr(dir.listed ? (dir.listed_now ? "ja, som {name}" : "ja, ansluter …") : "nej", { name: state.me.display_name });
      $("listedBadge").className = "badge" + (dir.listed ? "" : " off");
      $("listedBtn").textContent = tr(dir.listed ? "Sluta synas" : "Bli synlig");
      $("listedBtn").dataset.listed = dir.listed ? "no" : "yes";
      $("listedBtn").hidden = far && !ownerPg;
    }
    const friendIds = {}; state.contacts.forEach((c) => { friendIds[c.dap_id] = true; });
    const askedIds = {}; (state.asked || []).forEach((a) => { askedIds[a] = true; });
    const askingIds = {}; state.friend_requests.forEach((r) => { askingIds[r.dap_id] = true; });
    setHtml($("found"), found === null ? "" : found.entries.length
      ? found.entries.map((p) => `<div class="meeting"><div><b>${esc(p.display_name)}</b><div class="mono">${esc(p.dap_id)}</div></div><div>${
          (state.blocked || []).some((b) => b.dap_id === p.dap_id) ? esc(tr("blockerad"))
          : friendIds[p.dap_id] ? esc(tr("vän"))
          : askingIds[p.dap_id] ? `<button data-accept="${esc(p.dap_id)}">${esc(tr("Acceptera"))}</button>`
          : askedIds[p.dap_id] ? esc(tr("frågad, väntar på svar"))
          : `<button data-ask="${esc(p.dap_id)}" data-ask-name="${esc(p.display_name)}">${esc(tr("Bli vänner"))}</button>`}</div></div>`).join("") + (found.total > found.entries.length ? `<div class="small">${esc(tr("Visar {a} av {b}. Sök på ett namn för att hitta fler.", { a: found.entries.length, b: found.total }))}</div>` : "")
      : `<div class="empty">${esc(tr("Ingen hittades."))}</div>`);
    const live = state.me.live_folder;
    const askLive = live === null && (!far || ownerPg);
    $("liveAsk").innerHTML = askLive ? questionLive() : "";
    $("firstStart").hidden = !(askList || askLive);
    $("liveRow").hidden = live === undefined;
    $("liveBadge").textContent = live ? tr(state.me.live_files === 1 ? "på: {n} fil" : "på: {n} filer", { n: state.me.live_files }) : tr("av");
    $("liveBadge").className = "badge" + (live ? "" : " off");
    $("liveBtn").textContent = tr(live ? "Stäng av" : "Slå på");
    $("liveBtn").dataset.live = live ? "no" : "yes";
    $("liveBtn").hidden = far && !ownerPg;

    // ---- the AI agent (the advisor): a model that may look, propose or share inside the owner's rules; never more ----
    const adv = state.advisor;
    $("advisorPanel").hidden = !adv;
    if (adv) {
      const aud = AUD();
      $("advisorHint").textContent = adv.off
        ? tr("Avstängd. Ingen AI-agent kommer åt DAP-Share.")
        : tr("En modell kan tala med agenten ({level}). Den når aldrig knappen, slussen, vännerna eller innehållet, utom filerna i ditt bibliotek om du tillåtit det.", { level: LEVEL()[adv.level] }) + (adv.level === 2 && adv.rules ? tr(" Regler: {aud}, högst {h} h, högst {f} filer åt gången", { aud: adv.rules.audiences.map((a) => or(aud[a], a)).join(", "), h: adv.rules.max_hours, f: adv.rules.max_files }) + (adv.rules.kinds ? tr(", bara {x}", { x: adv.rules.kinds.join(", ") }) : "") + (adv.rules.files ? tr(", bara {x}", { x: adv.rules.files.join(", ") }) : "") + "." : "");
      // The level can be chosen here when the agent lets the screen choose it (the Python agent and the Mac app).
      $("levelRow").hidden = !adv.connect || far;
      $("readLibRow").hidden = !adv.connect || far;
      if (adv.connect && document.activeElement !== $("readLibIn")) $("readLibIn").checked = adv.read_library !== false;
      if (adv.connect && document.activeElement !== $("levelIn")) $("levelIn").value = adv.off ? "off" : String(adv.level);
      $("connectBox").hidden = !adv.connect || !!adv.off || far;
      if (adv.connect && !far) {
        const c = adv.connect;
        $("claudeCfg").textContent = JSON.stringify({ mcpServers: { "dap-share": { command: c.command, args: c.args } } }, null, 2);
        const toml = (v) => JSON.stringify(v); // a TOML basic string is written like a JSON string
        $("codexCfg").textContent = "[mcp_servers.dap-share]\ncommand = " + toml(c.command) + "\nargs = [" + c.args.map(toml).join(", ") + "]\n";
      }
      const decided = adv.proposals.filter((p) => p.status !== "pending").slice(-5).reverse();
      const STATUS = { accepted: tr("du sa ja"), declined: tr("du sa nej"), withdrawn: tr("togs tillbaka") };
      $("proposalsHead").hidden = !decided.length;
      $("proposals").innerHTML = decided.length ? `<div class="small">${decided.map((p) => `${when(or(p.decided_at, p.at))} ${p.files.map(esc).join(", ")} → ${or(STATUS[p.status], esc(p.status))}`).join("<br>")}</div>` : "";
    }
    const w = waitingNow();
    renderDevice(dev);
    renderHome(far, w);
    renderStart(far);
    renderAiFlow(far);
    renderNp();
    renderWaiting(far, w, (askList ? questionList() : "") + (askLive ? questionLive() : ""));
    renderFriends(far, w);
    renderPerson(far);
    renderShare();
    renderProjects(far);
    renderSettings(far);
    renderJournal();
  }

  // ---- the share folder: what is in it, and what the owner chooses to offer ----
  const KIND_NAMES = { DOCUMENT: tr("dokument"), IMAGE: tr("bild"), VIDEO: tr("video"), AUDIO: tr("ljud"), ARCHIVE: tr("arkiv"), CONTACT_CARD: tr("kontaktkort"), LINK: tr("länk") };
  let folderFiles = [];
  async function folder() {
    try {
      const r = await api("GET", "folder");
      if (!r || r.files === undefined) return; // not an answer about the folder
      folderSeen = true;
      $("sharePanel").hidden = !r.folder;
      $("goSend").hidden = !r.folder; // an agent without a share folder has nothing to send from
      $("openFolderBtn").hidden = !r.folder || !$("folderBar").hidden && !document.querySelector('#folderBar [data-folder="share"]').hidden;
      if (!r.folder) return;
      $("openFolderBtn").disabled = !(state && state.me.can_open_folder);
      $("folderHint").textContent = r.folder.split(/[\\/]/).slice(-2).join("/");
      $("folderHint").title = r.folder;
      const checked = new Set([...document.querySelectorAll("#folder input:checked")].map((i) => i.value));
      folderFiles = r.files;
      $("folder").innerHTML = r.files.map((f) => `<tr><td><input type="checkbox" value="${esc(f.filename)}" ${f.shareable ? "" : "disabled"} ${checked.has(f.filename) ? "checked" : ""}></td><td>${esc(f.filename)}</td><td class="small">${[KIND_NAMES[f.kind], trServer(f.label), kb(f.size_bytes)].filter(Boolean).map(esc).join(" · ")}</td><td class="small">${f.shareable ? "" : esc(tr("delas inte: ") + trServer(f.reason))}</td></tr>`).join("") || '<tr><td class="empty">' + esc(tr("Mappen är tom.")) + "</td></tr>";
    } catch {}
  }
  // The cloud's switch and its red last button (docs/CLOUD.md §9.6, §9.2, §9.3): the computer's own screen only.
  $("cloudOnBtn").onclick = async () => {
    const r = await post("deputy/on");
    if (!(r && r.ok)) toast(tr("Gick inte: ") + trServer(r && r.error));
    refresh(true);
  };
  $("cloudOffBtn").onclick = async () => {
    if (!confirm(tr("Det som ligger i molnet raderas. Slår du på igen skickas allt på nytt."))) return;
    const r = await post("deputy/off");
    if (!(r && r.ok)) toast(tr("Gick inte: ") + trServer(r && r.error));
    refresh(true);
  };
  $("quitBtn").onclick = async () => {
    if (!confirm(tr("Stäng av DAP-Share? Ingen kan nå dig förrän du öppnar appen igen."))) return;
    try { await post("quit"); } catch (e) {}
    document.body.innerHTML = '<div class="container"><h1>' + esc(tr("DAP-Share är avstängd")) + '</h1><p class="small">' + esc(tr("Öppna appen igen när du vill dela eller ta emot. Det du redan släppt in ligger kvar i din mapp.")) + "</p></div>";
  };
  async function find() {
    $("findBtn").disabled = true;
    try {
      const r = await post("find", { query: $("findIn").value.trim() });
      if (r.error) { found = null; toast(tr("Gick inte: ") + trServer(r.error)); } else found = r;
    } finally { $("findBtn").disabled = false; refresh(); }
  }
  $("findBtn").onclick = find;
  $("findIn").onkeydown = (e) => { if (e.key === "Enter") find(); };
  $("libraryBtn").onclick = async () => { const r = await post("library/open"); if (!r.ok) toast(tr("Mappen gick inte att öppna")); };
  $("receivedBtn").onclick = async () => { const r = await post("received/open"); if (!r.ok) toast(tr("Mappen gick inte att öppna")); };
  $("openFolderBtn").onclick = async () => { const r = await post("folder/open"); if (!r.ok) toast(tr("Mappen gick inte att öppna")); };
  // The same three from the bar at the top (docs/SCREEN.md §1). On the owner's phone the page around
  // the screen shows the folder its own way, and the agent is asked nothing. That way is not this
  // screen's code: what it throws, or a promise of it that fails, is said as a folder that did not open.
  const FOLDER_OPEN = { share: "folder/open", received: "received/open", library: "library/open" };
  async function openFolder(place) {
    if (!state) return;
    // A project's own files (docs/AGENTS.md §3.8) are shown only by the page around a remote's screen.
    if (!FOLDER_OPEN[place] && !(state.me.remote && /^project:[0-9a-f]{16}$/.test(place))) return;
    if (state.me.remote) {
      try { if (FOLDER) await FOLDER(place); } catch (e) { toast(tr("Mappen gick inte att öppna")); }
      return;
    }
    const r = await post(FOLDER_OPEN[place]);
    if (!r.ok) toast(tr("Mappen gick inte att öppna"));
  }
  // The sheet under the owner's name: the address, as text and as a code, the relay, the agent, the version.
  $("who").onclick = () => { meOpen = !meOpen; $("meSheet").hidden = !meOpen; };
  $("idQrBtn").onclick = () => { if (!state) return; drawQr(state.me.dap_id, $("idQr")); $("idQrBox").hidden = false; };
  // Only the field the chosen audience needs is shown.
  function audienceFields() {
    const a = $("audienceIn").value;
    $("shareCodeIn").hidden = a !== "ANYONE_WITH_CODE";
    $("codeRow").hidden = a !== "ANYONE_WITH_CODE";
    $("listedIn").hidden = a !== "LISTED";
    setTimeout(frontNow, 0); // after the script's start: frontNow reads the view, declared below
  }
  $("audienceIn").onchange = audienceFields;
  audienceFields();
  $("shareBtn").onclick = async () => {
    const files = [...document.querySelectorAll("#folder input:checked")].map((i) => i.value);
    if (!files.length) return toast(tr("Bocka för minst en fil"));
    const body = { files, audience: $("audienceIn").value, hours: Number($("hoursIn").value) || 24 };
    if ($("shareCtxIn").value.trim()) body.context = $("shareCtxIn").value.trim();
    if (body.audience === "ANYONE_WITH_CODE" && $("shareCodeIn").value) body.code = $("shareCodeIn").value;
    if (body.audience === "LISTED" && $("listedIn").value.trim()) body.listed = $("listedIn").value.split(",").map((s) => s.trim()).filter(Boolean);
    const r = await post("policy", body);
    if (r.error) return toast(tr("Gick inte att dela: ") + r.error);
    toast(tr(r.policy.items.length === 1 ? "Delar {n} fil" : "Delar {n} filer", { n: r.policy.items.length }) + (r.skipped.length ? tr(", hoppade över {n}", { n: r.skipped.length }) : ""));
    lastCode = body.audience === "ANYONE_WITH_CODE" ? body.code : null;
    $("shareCodeIn").value = "";
    [].forEach.call(document.querySelectorAll("#folder input:checked"), (i) => { i.checked = false; });
    await refresh();
    setStep(3);
  };

  // ---- the views (docs/SCREEN.md §1): four reached with the icons, the places under them one tap away ----
  const PARENT = { waiting: "home", aiflow: "home", newproj: "home", person: "friends", meet: "friends", send: "share", receive: "share", projects: "share", project: "share", advisor: "settings", likes: "settings", allow: "settings", phone: "settings", connect: "settings", ailocal: "connect", aihelp: "connect", computer: "settings", cloud: "settings", journal: "home", about: "settings" };
  const VIEWS = ["home", "waiting", "friends", "person", "meet", "share", "send", "receive", "settings", "advisor", "likes", "allow", "phone", "connect", "computer", "cloud", "journal", "about", "projects", "project", "ailocal", "aihelp", "aiflow", "newproj"];
  let view = "home";
  let under = "home";           // the view a settings window lies over (docs/SCREEN.md §2.16)
  const wideNow = () => !!(window.matchMedia && window.matchMedia("(min-width: 980px)").matches);
  const inSettings = (v) => { let t = v; while (PARENT[t] !== undefined) t = PARENT[t]; return t === "settings"; };
  // The window and the menu are the computer's: a phone or a tablet as a remote or a device keeps Settings as a page.
  const wsWindow = () => wideNow() && !(state && state.me && (state.me.remote || state.me.device));
  const baseView = () => (document.body.classList.contains("modal") ? under : view);
  let step = 1;
  // What is in front, for a page around the screen that is only met while it shows it (docs/CLOUD.md
  // §11.3: the owner's page of an owner with only a phone, window.DAP_FRONT): "meet" for Add a friend,
  // "code" for a share with a code being made (step 2) or shown (step 3).
  const FRONT_HOOK = typeof window.DAP_FRONT === "function" ? window.DAP_FRONT : null;
  function frontNow() {
    if (!FRONT_HOOK) return;
    const f = [];
    if (view === "meet") f.push("meet");
    const coded = $("audienceIn").value === "ANYONE_WITH_CODE";
    if (view === "send" && ((step === 2 && coded) || (step === 3 && lastCode))) f.push("code");
    try { FRONT_HOOK(f); } catch (e) {}
  }
  // The meeting window's line (docs/CLOUD.md §11.3): until when the page is visible, or why not and *Synlig igen?*.
  function renderMeetWindow(w) {
    const html = !w ? "" : w.open && w.until ? esc(tr("Synlig för den du träffar till {t}. Håll sidan öppen.", { t: new Date(w.until).toLocaleTimeString(LOCALE, { hour: "2-digit", minute: "2-digit" }) }))
      : w.error === "other-tab" ? esc(tr("DAP-Share är öppet i en annan flik: använd den.")) + ` <button class="quiet tiny" data-meet-again="1">${esc(tr("Synlig igen?"))}</button>`
      : w.error ? esc(tr("Når inte reläet just nu. Har telefonen internet?")) + ` <button class="quiet tiny" data-meet-again="1">${esc(tr("Synlig igen?"))}</button>`
      : w.closed ? esc(tr(w.closed === "time" ? "Inte synlig längre: tio minuter har gått sedan du tryckte senast." : w.closed === "hidden" ? "Inte synlig: sidan var i bakgrunden." : "Inte synlig: reläet släppte sidan.")) + ` <button class="quiet tiny" id="meetAgain" data-meet-again="1">${esc(tr("Synlig igen?"))}</button>`
      : w.front.length ? esc(tr("Gör telefonen synlig …")) : "";
    const inMeet = !!w && w.front.indexOf("meet") !== -1;
    const inCode = !!w && w.front.indexOf("code") !== -1;
    setHtml($("meetWindow"), inMeet ? html : "");
    $("meetWindow").hidden = !inMeet || !html;
    setHtml($("codeWindow"), inCode ? html + `<div>${esc(tr("Den andra hämtar med koden bara medan den här sidan är öppen och i förgrunden."))}</div>` : "");
    $("codeWindow").hidden = !inCode;
  }
  function setStep(n) {
    step = n;
    [].forEach.call(document.querySelectorAll(".step"), (el) => { el.hidden = Number(el.getAttribute("data-step")) !== n; });
    [].forEach.call(document.querySelectorAll("#stepper li"), (li) => { const k = Number(li.getAttribute("data-s")); li.className = k === n ? "on" : k < n ? "done" : ""; });
    if (n === 2) {
      const files = [].map.call(document.querySelectorAll("#folder input:checked"), (i) => i.value);
      $("chosen").textContent = tr(files.length === 1 ? "{n} fil: {names}" : "{n} filer: {names}", { n: files.length, names: files.join(", ") });
      if (!$("shareCodeIn").value) $("shareCodeIn").value = newCode();
    }
    frontNow();
  }
  // Discard with five seconds of undo (docs/SCREEN.md §3): nothing is posted before the five seconds
  // are over, or before the owner leaves the view. Undo within them posts nothing. A page closed
  // before the post leaves the file held, which is the safe side.
  function discardLater(id) {
    if (discarding[id]) return;
    discarding[id] = setTimeout(() => discardNow(id), 5000);
  }
  function discardNow(id) {
    if (!discarding[id]) return;
    clearTimeout(discarding[id]);
    delete discarding[id];
    post("discard", { delivery_id: id }).then((r) => { if (!(r && r.ok)) toast(tr("Gick inte att kasta: filen var inte längre förseglad")); return refresh(); }, () => {});
  }
  function flushDiscards() { Object.keys(discarding).forEach(discardNow); }
  function go(to) {
    if (to !== "cloud") lockShown = null; // a lock code is shown once: leaving the page forgets it
    if (to !== "person") levelAsk = null; // the question before level 3 is asked again from the start
    if (to !== "person") releaseAsk = null; // offered once, on the person's page
    if (to !== "ailocal" && aiFresh) { aiFresh = null; setHtml($("aiLine"), ""); } // the line is shown once (docs/AGENTS.md §1.3)
    if (to !== "connect") { aiRemoveAsk = null; aiRenameOpen = null; }
    if (to !== "project") { projAiOpen = null; projAiWarn = null; projScheduleOpen = null; }
    if (to !== "project") { projForm = null; projStopAsk = null; projRemoveAsk = null; projStartAsk = null; projExtendOpen = null; projPeek = null; } // a question on the project page is asked again from the start
    if (to !== "project") ghDropAsk = ghMergeAsk = null;
    if (gh && !((to === "newproj" && gh.on === "np") || (to === "project" && gh.on !== "np"))) { // the sign-in is not left waiting behind another page
      if (gh.s === "code") ghCall("github/cancel");
      ghStop(); gh = null;
    }
    if (VIEWS.indexOf(to) < 0) to = "home";
    if (to === "project" && !projOpen && !projForm) to = "projects";
    if (to === "person" && !personOpen) to = "friends";
    if (view === "waiting" && to !== "waiting") flushDiscards();
    // On a wide window Settings is a window over the page (§2.16): its rows on the left, the chosen page on the right.
    const modal = wsWindow() && inSettings(to);
    if (modal && to === "settings") {
      const rows = document.querySelectorAll("#moreBox .slist button.sbtn[data-go]");
      for (let i = 0; i < rows.length; i++) if (!rows[i].hidden) { to = rows[i].getAttribute("data-go"); break; }
    }
    if (modal && !inSettings(view)) under = view;
    if (!modal && inSettings(under)) under = "home";
    view = to;
    const base = modal ? under : to;
    document.body.classList.toggle("modal", modal);
    document.body.classList.remove("userMenu");
    if (to !== "home") startOpen = false;
    if (base !== "home") document.body.classList.remove("chat", "chatSide", "startPage"); // the conversation fills the window only on Home (§2.14)
    [].forEach.call(document.querySelectorAll(".view"), (el) => {
      const v = el.getAttribute("data-view");
      el.hidden = !(v === to || (modal && (v === under || v === "settings")));
      el.classList.toggle("inModal", modal && v === to);
      el.classList.toggle("modalNav", modal && v === "settings" && to !== "settings");
    });
    let row = to; while (PARENT[row] !== undefined && PARENT[row] !== "settings") row = PARENT[row];
    [].forEach.call(document.querySelectorAll("#moreBox button.sbtn"), (b) => { b.classList.toggle("on", modal && b.getAttribute("data-go") === row); });
    setHtml($("modalBar"), modal ? `${PARENT[to] !== "settings" && to !== "settings" ? `<button class="quiet tiny" data-go="${esc(PARENT[to])}">‹ ${esc(tr("Tillbaka"))}</button>` : ""}<b>${esc(tr("Inställningar"))}</b><button class="quiet tiny" id="modalClose" data-ws="modalClose" aria-label="${esc(tr("Stäng"))}">✕</button>` : "");
    if (to !== "project") projFromFeed = false;
    const fromFeed = to === "project" && projFromFeed; // opened from home's feed: Tillbaka leads home again
    let top = fromFeed ? "home" : base;
    while (PARENT[top] !== undefined) top = PARENT[top]; // a place under a place lights its view's icon
    [].forEach.call(document.querySelectorAll("#tabs button"), (b) => { b.classList.toggle("on", b.getAttribute("data-go") === top); });
    $("backBtn").hidden = modal || PARENT[to] === undefined; // not on the four views themselves, where the icons already lead (docs/SCREEN.md §1)
    $("backBtn").dataset.go = fromFeed ? "home" : or(PARENT[to], "home"); // back goes to the view the place belongs to
    if (to === "send") setStep(state && state.policies.length ? 3 : 1);
    frontNow();
    if (to === "meet" && (!(state && state.me.device) || (state && state.me.can_meet))) { $("codeBody").hidden = false; $("codeFold").classList.add("open"); if ($("qrBox").hidden) $("tokenBtn").click(); } // the code is what this screen is for: show it at once
    if (TRANSPORT && (to === "meet" || to === "friends") && !(state && state.me.device)) nearby(); // a device has no network to look in (docs/CLOUD.md §10.12)
    if (TRANSPORT && to === "send") folder();
    try { if (location.hash.slice(1) !== (to === "home" ? "" : to)) history.pushState(null, "", to === "home" ? location.pathname + location.search : "#" + to); } catch (e) {}
    if (!modal) window.scrollTo(0, 0);
    if (state) refresh();
  }
  // A friend's level set (docs/AGENTS.md §2.6). An agent before levels is asked friends/direction (on is 2, off 1).
  // A lowering on a device is done on the phone at once and by the computer at its turn: the screen says so.
  async function setLevel(dap_id, level) {
    const c = state.contacts.filter((x) => x.dap_id === dap_id)[0];
    const lower = !!c && level < levelNow(c);
    const raise = !!c && level > levelNow(c);
    const r = hasLevel(c) ? await post("friends/level", { dap_id, level }) : await post("friends/direction", { dap_id, receive_without_button: level >= 2 });
    if (r && r.error) return toast(tr("Gick inte: ") + trServer(r.error));
    if (r && r.ok === false) return toast(tr("Gick inte: ") + trServer(r.reason || ""));
    if (lower && state.me.device && !state.me.owner_page) toast(tr("Sänkt nu. Datorn följer när den är på."));
    // A raise does not let in what already waits (§2.7): the screen offers it once.
    const n = raise ? heldFrom(dap_id).length : 0;
    releaseAsk = n ? { dap_id, n } : null;
    if (n && state) refresh();
  }
  function openPerson(dap_id) {
    if (personOpen !== dap_id) personMoreOpen = false;
    personOpen = dap_id;
    shelfOpen = dap_id;
    go("person");
  }
  window.addEventListener("popstate", () => go(location.hash.slice(1) || "home"));
  $("toStep2").onclick = () => {
    if (!document.querySelectorAll("#folder input:checked").length) return toast(tr("Bocka för minst en fil"));
    setStep(2);
  };
  // A code nobody has to invent: two words and four digits, from the browser's own randomness.
  const CODE_A = "amber azure bold brave bright calm clever cosmic crisp dapper eager early fancy fresh gentle glad golden green happy humble jolly keen kind lively lucky mellow merry mighty neat noble proud quick quiet rapid royal shiny silver smart snowy solar steady sunny swift tidy vivid warm wild wise young zesty".split(" ");
  const CODE_B = "otter falcon maple river comet badger cedar dolphin ember finch garnet harbor iris jaguar koala lantern meadow nectar orchid panda quartz raven saffron tiger umber violet walnut yarrow zebra alpaca birch coral dune eagle fjord glacier heron island juniper kestrel lotus mango narwhal oak pebble robin spruce thistle willow".split(" ");
  function newCode() {
    const r = new Uint32Array(3);
    (window.crypto || window.msCrypto).getRandomValues(r);
    return CODE_A[r[0] % CODE_A.length] + "-" + CODE_B[r[1] % CODE_B.length] + "-" + String(1000 + (r[2] % 9000));
  }
  $("newCodeBtn").onclick = () => { $("shareCodeIn").value = newCode(); };

  // ---- telling the other person: the owner's own WhatsApp, Telegram, mail or Messages opens with the text
  // written; the owner picks who gets it and presses send. DAP-Share itself sends nothing and keeps no contacts.
  // ?invite: messengers keep a link's card for a long time, so a new card goes with a new link.
  const LANDING = "https://dapshare.app/beta/?invite";
  const PRIVACY = "https://dapshare.app/beta/privacy.html";
  $("privacyLink").href = PRIVACY;
  let lastCode = null; // the code of the last share, in this page only: the agent never shows a code back
  // The link goes first: WhatsApp, Telegram and iMessage show the first link's card (the logo and
  // the line under it, from the landing page's Open Graph tags) above the text.
  function inviteText(linkShownApart) {
    const coded = state.policies.some((p) => p.audience === "ANYONE_WITH_CODE");
    const lines = linkShownApart ? [] : [LANDING, ""];
    // Numbered as they come: the code step is there only when the share has a code.
    const steps = [
      tr("Hämta appen från länken och dra den till Program."),
      tr("Lösenordet till sidan får du av mig separat."),
      // Not signed by Apple: the first double-click is refused, so say how to open it before it happens.
      tr("Första gången: högerklicka på appen och välj Öppna."),
      tr("Klistra in min adress under Ta emot: {addr}", { addr: state.me.dap_id }),
    ];
    if (coded) steps.push(lastCode ? tr("Koden: {code}", { code: lastCode }) : tr("Koden får du av mig separat."));
    steps.push(tr("Tryck Hämta."));
    lines.push(tr("Från min agent till din: filer väntar på dig."));
    steps.forEach((t, i) => lines.push(i + 1 + ". " + t));
    return lines.join("\n");
  }
  function openLink(url) {
    const a = document.createElement("a");
    a.href = url;
    if (/^https:/.test(url)) { a.target = "_blank"; a.rel = "noopener"; }
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
  }
  function sendInvite(how) {
    if (!state) return;
    const text = inviteText();
    const enc = encodeURIComponent;
    if (how === "whatsapp") openLink("https://wa.me/?text=" + enc(text));
    else if (how === "telegram") openLink("https://t.me/share/url?url=" + enc(LANDING) + "&text=" + enc(inviteText(true))); // Telegram puts the link above the text itself
    else if (how === "email") openLink("mailto:?subject=" + enc(tr("Filer till dig via DAP-Share")) + "&body=" + enc(text));
    else if (how === "sms") openLink("sms:&body=" + enc(text));
    else copyText(text).then((ok) => toast(tr(ok ? "Meddelandet är kopierat" : "Markera och kopiera själv")));
  }

  // Enter or space on a line of the feed is a press on it.
  document.addEventListener("keydown", (e) => {
    const k = e.key;
    if ((k === "Enter" || k === " " || k === "Spacebar") && e.target && e.target.getAttribute && e.target.getAttribute("data-feed-proj")) { e.preventDefault(); e.target.click(); }
  });
  document.addEventListener("click", async (e) => {
    const b = e.target.closest("button");
    if (!b) {
      // A row in Waiting, tapped beside its buttons: the review's words (or Block) open under it.
      const row = e.target.closest ? e.target.closest("[data-item]") : null;
      if (row) { const id = row.getAttribute("data-item"); if (expanded[id]) delete expanded[id]; else expanded[id] = true; refresh(true); }
      // A line of the feed opens its project (docs/SCREEN.md §2.6; the owner's word 2026-12-11).
      const line = e.target.closest ? e.target.closest("[data-feed-proj]") : null;
      if (line) {
        // The line's own thing is brought in front: a report or a note under Mer, a file at the files tile.
        const kind = line.getAttribute("data-feed-kind");
        projFromFeed = true;
        await projectPress(line, { proj: "go", projId: line.getAttribute("data-feed-proj") });
        if (view !== "project") { projFromFeed = false; return; }
        projMoreOpen = kind === "report" || kind === "note";
        await refresh(true);
        const at = $(kind === "report" ? "projReports" : kind === "note" ? "projNotes" : kind === "file" ? "projTile" : "") || (kind === "report" ? $("projLast") : null);
        if (at && at.scrollIntoView) { at.scrollIntoView({ block: "center" }); at.classList.add("fromFeed"); setTimeout(() => { at.classList.remove("fromFeed"); }, 2500); }
        return;
      }
      return;
    }
    const d = b.dataset;
    if (d.grip) return;
    if (d.ws) return wsPress(b, d); // docs/SCREEN.md §2.16: the panel, search, "Behöver dig", the start page
    if (b.id === "moreToggle" && wsWindow()) return wsMenu(!document.body.classList.contains("userMenu")); // the menu at the bottom left
    if (d.send) return sendInvite(d.send);
    if ((b.id === "tabHome" || b.classList.contains("homeBtn")) && (wideNow() || view === "home")) { startOpen = false; feedFilter = ""; try { localStorage.setItem("beta-dap_feed_open", ""); } catch (e) {} document.body.classList.remove("chatSide"); return view === "home" ? refresh(true) : go("home"); }
    if (d.go) return go(d.go);
    if (d.proj) return projectPress(b, d); // docs/AGENTS.md §7: every project press
    if (d.wake) return wakePress(b, d); // docs/SCREEN.md §2.18: waking the owner's AI at once
    if (d.ai) return aiPress(b, d); // docs/AGENTS.md §1.3: the owner's AI connections
    if (d.af) return afPress(b, d); // docs/SCREEN.md §2.7: Koppla en AI, in steps
    if (d.np) return npPress(b, d); // docs/SCREEN.md §2.8: Nytt projekt, in steps
    if (d.gh) return ghPress(b, d); // docs/GITHUB.md: a repository in a project
    if (d.talk) return talkPress(b, d); // docs/SCREEN.md §2.13: the conversation's own presses
    if (d.feedFilter !== undefined) { startOpen = false; feedFilter = d.feedFilter; try { localStorage.setItem("beta-dap_feed_open", feedFilter); } catch (e) {} document.body.classList.remove("chatSide"); return view === "home" ? refresh(true) : go("home"); }
    if (d.chatSide) { document.body.classList.toggle("chatSide"); return; } // the projects as a drawer (§2.14)
    if (d.folder) return openFolder(d.folder);
    if (d.stepGo) return setStep(Number(d.stepGo));
    if (d.personMore) { personMoreOpen = !personMoreOpen; return refresh(true); }
    if (d.fold) { const body = $(d.fold); body.hidden = !body.hidden; b.classList.toggle("open", !body.hidden); return; }
    if (d.cloudList) { cloudOpen[d.cloudList] = !cloudOpen[d.cloudList]; return refresh(true); }
    if (d.cloudAgain) { const r = await post("deputy/again"); if (!(r && r.ok)) toast(tr("Gick inte: ") + trServer(r && r.error)); }
    else if (d.cloudReseal) { const r = await post("deputy/reseal"); if (!(r && r.ok)) toast(tr("Gick inte: ") + trServer(r && r.error)); }
    else if (d.cloudUndrop) { const r = await post("deputy/undrop", { slots: [d.cloudUndrop] }); if (!(r && r.ok)) toast(tr("Gick inte: ") + trServer(r && r.error)); }
    else if (d.cloudKeep) { const r = await post("deputy/keep", { id: d.cloudKeep, keep: d.keep === "1" }); if (!(r && r.ok)) toast(tr("Gick inte: ") + trServer(r && r.error)); }
    else if (d.cloudUnshut) { const r = await post("deputy/unshut", { key: d.cloudUnshut, keep: d.keep === "1" }); if (!(r && r.ok)) toast(tr("Gick inte: ") + trServer(r && r.error)); }
    else if (d.cloudShut) { const r = await post("deputy/shut", { key: d.cloudShut }); if (!(r && r.ok)) toast(tr("Gick inte: ") + trServer(r && r.error)); }
    else if (d.cloudRemove) { removeAsk = d.cloudRemove; return go("phone"); } // the existing Remove, asked in the phone's row (docs/REMOTE.md §2.1)
    else if (d.cloudLock) { const r = await post("deputy/lock", { on: d.cloudLock === "1" }); if (!(r && r.ok)) toast(tr("Gick inte: ") + trServer(r && r.error)); lockShown = r && r.ok && r.code ? r.code : null; }
    if (d.cloudAgain || d.cloudReseal || d.cloudUndrop || d.cloudKeep || d.cloudUnshut || d.cloudShut || d.cloudLock) return refresh(true);
    if (d.filter) { journalFilter = d.filter; return refresh(true); }
    // The owner's phone as a device (docs/CLOUD.md §10.12): the page's own four, and what is only the screen's.
    if (d.refusedOk) { refusedSeen[d.refusedOk] = true; try { localStorage.setItem("beta-dap_refused_seen", JSON.stringify(refusedSeen)); } catch (err) {} return refresh(true); }
    if (d.ownerQr) { ownerQr = !ownerQr; return refresh(true); }
    if (d.ownerLostOk) { await post("owner/lost_seen"); return refresh(); }
    if (d.ownerStrangers) { const r = await post("owner/strangers", { on: d.ownerStrangers === "1" }); if (!(r && r.ok)) toast(tr("Gick inte: ") + trServer(r && r.error)); return refresh(); }
    if (d.cloudStrangers) { const r = await post("deputy/strangers", { on: d.cloudStrangers === "1" }); if (!(r && r.ok)) toast(tr("Gick inte: ") + trServer(r && r.error)); return refresh(); }
    if (d.ownerPair) { const r = await post("owner/pair"); if (!(r && r.ok)) toast(tr("Gick inte: ") + trServer(r && r.error)); return refresh(); }
    if (d.ownerCancel) { await post("owner/cancel"); return refresh(); }
    if (d.ownerAnswer) { await post("owner/answer", { yes: d.ownerAnswer === "1" }); return refresh(); }
    if (d.ownerRemoveAsk) { ownerRemoveAsk = d.ownerRemoveAsk; return refresh(true); }
    if (d.ownerRemoveNo) { ownerRemoveAsk = null; return refresh(true); }
    if (d.ownerRemoveYes) { ownerRemoveAsk = null; const r = await post("owner/remove", { key: d.ownerRemoveYes }); if (!(r && r.ok)) toast(tr("Gick inte: ") + trServer(r && r.error)); return refresh(); }
    if (d.ownerAgainAsk) { ownerAgainAsk = true; return refresh(true); }
    if (d.ownerAgainNo) { ownerAgainAsk = false; return refresh(true); }
    if (d.ownerAgain) { ownerAgainAsk = false; const r = await post("owner/again"); if (!(r && r.ok)) toast(tr("Gick inte: ") + trServer(r && r.error)); return refresh(); }
    if (d.fromPhoneNo) { await post("deputy/from_phone", { answer: "no" }); return refresh(); }
    if (d.fromPhoneGo) {
      const why = $("fromPhoneWhy");
      $("fromPhone").dataset.busy = "1"; // the card stays while the code is taken over and the agent starts again (docs/CLOUD.md §11.6)
      why.hidden = false;
      why.textContent = tr("Hämtar din DAP-Share ur molnet …");
      $("fromPhoneGo").disabled = true;
      let r = null;
      try { r = await post("deputy/recover", { code: $("fromPhoneCode").value }); } catch (err) { r = null; }
      if (r && r.ok) {
        $("fromPhoneCode").value = "";
        why.textContent = tr("Klart. DAP-Share startar om som {id}. Koppla sedan telefonen till datorn: Inställningar, Anslut en telefon.", { id: r.dap_id });
        return;
      }
      $("fromPhone").dataset.busy = "";
      $("fromPhoneGo").disabled = false;
      why.textContent = tr(FROM_PHONE_WHY[r && r.error] || FROM_PHONE_WHY.unreachable);
      return;
    }
    if (d.ownerCode) { if (typeof window.DAP_RECOVERY_CODE === "function") window.DAP_RECOVERY_CODE(); return; }
    if (d.ownerJoin) { if (typeof window.DAP_JOIN === "function") window.DAP_JOIN(); return; }
    if (d.deviceShutAsk) { shutAsk = d.deviceShutAsk; return refresh(true); }
    if (d.deviceShutNo) { shutAsk = null; return refresh(true); }
    if (d.deviceShutYes) { shutAsk = null; const r = await post("device/shut", { key: d.deviceShutYes }); if (!(r && r.ok)) toast(tr("Gick inte: ") + trServer(r && r.error)); return refresh(); }
    if (d.deviceFetch) { busy(tr("hämtar …")); try { const r = await post("device/fetch", { slot: d.deviceFetch }); if (!(r && r.ok)) toast(tr("Gick inte: ") + trServer(r && r.error)); else if (r.held === "day") toast(tr("Dagens gräns för hämtning är nådd. Hämta mer per dag finns under Inställningar.")); } finally { busy(null); } return refresh(); }
    if (d.dayBytes) { const r = await post("device/day_bytes", { n: Number(d.dayBytes) }); if (!(r && r.ok)) toast(tr("Gick inte: ") + trServer(r && r.error)); return refresh(); }
    if (d.journal) { journalFilter = d.journal; return go("journal"); }
    if (d.person) return openPerson(d.person);
    if (d.copy) return copyText(d.copy).then((ok) => toast(tr(ok ? "Adressen är kopierad" : "Markera adressen och kopiera den själv")));
    if (d.undo) { clearTimeout(discarding[d.undo]); delete discarding[d.undo]; return refresh(true); }
    if (d.discard) { discardLater(d.discard); return refresh(true); }
    if (d.release) { await post("release", { delivery_id: d.release }); toast(tr("Insläppt i hubben")); }
    else if (d.greenAll) {
      // Up to ten the green ones go in with this press, each by its own id: exactly the files the bar
      // counted, never one the owner threw away whose discard is still on its way. Above ten the
      // owner sees the list first.
      if (Number(d.greenAll) > 10) return go("waiting");
      const w = waitingNow();
      let a = 0;
      for (let i = 0; i < w.green.length; i++) {
        const r = await post("release", { delivery_id: w.green[i].id });
        if (r && r.ok) a++;
      }
      toast(tr("{a} släpptes in, {b} väntar", { a, b: w.held.length - a }));
    }
    else if (d.accept) { const r = await post("friends", { dap_id: d.accept }); toast(r && r.later ? tr("Görs när datorn är på") : r && r.ok === false ? tr("Gick inte: ") + trServer(r.error || r.reason) : tr("Vän tillagd")); }
    else if (d.decline) { await post("friends/decline", { dap_id: d.decline }); }
    else if (d.block) {
      if (!confirm(tr("Blockera {name}? De får inget från dig, och deras förfrågningar visas inte. De får inte veta det.", { name: d.blockName || d.block }))) return;
      const r = await post("friends/block", { dap_id: d.block, display_name: d.blockName });
      if (r.error) toast(tr("Gick inte: ") + r.error); else { toast(tr("Blockerad")); if (shelfOpen === d.block) shelfOpen = null; if (personOpen === d.block) { personOpen = null; if (view === "person") go("friends"); } }
    }
    else if (d.unblock) { await post("friends/unblock", { dap_id: d.unblock }); toast(tr("Blockeringen är hävd")); }
    else if (d.demote) { await post("friends/demote", { dap_id: d.demote }); }
    else if (d.remove) { await post("friends/remove", { dap_id: d.remove }); if (personOpen === d.remove) { personOpen = null; if (view === "person") go("friends"); } }
    else if (d.befriend) { await post("friends", { dap_id: d.befriend }); toast(tr("Vän tillagd")); }
    else if (d.listed) { await post("listed", { on: d.listed === "yes" }); toast(tr(d.listed === "yes" ? "Nu kan andra hitta dig" : "Du syns inte i katalogen")); }
    else if (d.ask) {
      busy(tr("skickar vänförfrågan …"));
      try {
        // The directory's name goes with the ask, so the row "Frågad · väntar på svar" can carry it (docs/SCREEN.md §5.1, §8.1).
        const r = await post("friends/ask", { dap_id: d.ask, display_name: d.askName || null });
        if (r.error) toast(tr("Gick inte: ") + r.error);
        else toast(tr(r.friend_request === "accepted" ? "Ni är vänner nu" : r.later ? "Förfrågan skickas när de är online" : "Vänförfrågan skickad"));
      } finally { busy(null); }
    }
    else if (d.unask) { const r = await post("friends/unask", { dap_id: d.unask }); if (r && r.error) toast(tr("Gick inte: ") + trServer(r.error)); else toast(tr("Förfrågan är tillbakatagen")); }
    // The standing yes per friend (docs/SCREEN.md §4): on or off, and either answer clears the pause.
    else if (d.direction) { const r = await post("friends/direction", { dap_id: d.direction, receive_without_button: d.on === "1" }); if (r && r.error) toast(tr("Gick inte: ") + trServer(r.error)); }
    // A friend's level (docs/AGENTS.md §2.6): lower at once; level 3 is asked first, in red (the second press sets it).
    else if (d.level && d.levelFor) {
      const lv = Number(d.level);
      if (lv === 3) { levelAsk = d.levelFor; if (view !== "person" || personOpen !== d.levelFor) return openPerson(d.levelFor); }
      else { levelAsk = null; await setLevel(d.levelFor, lv); }
    }
    else if (d.levelYes) { levelAsk = null; await setLevel(d.levelYes, 3); }
    else if (d.levelNo) { levelAsk = null; }
    // The files that waited before a raise (§2.7): the owner's own press on each; red stays, as for any press.
    else if (d.releaseWaiting) {
      releaseAsk = null;
      const held = heldFrom(d.releaseWaiting);
      let done = 0;
      for (const x of held) { const r = await post("release", { delivery_id: x.id }); if (r && r.ok) done += 1; }
      toast(done === held.length ? tr("{n} insläppta", { n: done }) : tr("{n} insläppta, {m} väntar kvar", { n: done, m: held.length - done }));
      refresh();
    }
    else if (d.releaseNot) { releaseAsk = null; refresh(); }
    else if (d.removeFor) { const r = await post("policy/remove_for", { dap_id: d.removeFor }); toast(r && r.ok ? tr(r.removed === 1 ? "{n} delning stoppad" : "{n} delningar stoppade", { n: r.removed }) : tr("Gick inte: ") + trServer(r && r.error)); }
    else if (d.live) { await post("live", { on: d.live === "yes" }); toast(tr(d.live === "yes" ? "Dina vänner ser nu din delningsmapp" : "Dina vänner ser inte mappen")); }
    else if (d.browse) {
      busy(tr("tittar i mappen …"));
      try { const r = await post("browse", { dap_id: d.browse }); if (r.error) toast(tr("Gick inte: ") + r.error); else shelfOpen = d.browse; } finally { busy(null); }
    }
    else if (d.fetch || d.fetchAll) {
      busy(tr("hämtar …"));
      try {
        const r = await post("fetch", d.fetchAll ? { dap_id: shelfOpen } : { dap_id: shelfOpen, ids: [d.fetch] });
        if (r.error) toast(tr("Gick inte: ") + r.error);
        else {
          // A file the owner already has is skipped, and that is not a failure.
          const had = r.results.filter((x) => x.status === "skipped" && x.reason === "redan mottagen").length;
          const got = r.results.filter((x) => x.status === "released" || x.status === "held").length;
          const failed = r.results.length - got - had;
          // Why a file was not taken (docs/CLOUD.md §11.12, 3.4): the first reason, in the screen's language.
          const why = r.results.filter((x) => x.status === "skipped" && x.reason && x.reason !== "redan mottagen").map((x) => x.reason)[0];
          toast(tr(got === 1 ? "Hämtade {n} fil" : "Hämtade {n} filer", { n: got }) + (had ? tr(", {n} hade du redan", { n: had }) : "") + (failed ? tr(", {n} gick inte", { n: failed }) : "") + (why ? " (" + tr(why) + ")" : ""));
        }
      } finally { busy(null); }
    }
    else if (d.shelfClose) { shelfOpen = null; }
    else if (d.meetAgain) { const r = await post("meet/again"); if (!(r && r.ok)) toast(tr("Gick inte: ") + trServer(r && r.error)); }
    else if (d.meetNearby) { const a = JSON.parse(d.meetNearby); await meet({ host: a.host, port: a.port, nearby: true }); }
    else if (d.unshare !== undefined) { const gone = await post("policy/remove", { index: Number(d.unshare), what: d.what }); toast(tr(gone && gone.ok ? "Delas inte längre" : "Den delningen fanns inte kvar")); }
    else if (d.acceptProposal) {
      const codeIn = document.querySelector(`[data-code-for="${d.acceptProposal}"]`);
      const r = await post("proposals/accept", { id: d.acceptProposal, code: (codeIn && codeIn.value) || undefined });
      toast(r.ok ? tr(r.policy.items.length === 1 ? "Delar {n} fil" : "Delar {n} filer", { n: r.policy.items.length }) + tr(" som rådgivaren föreslog") : tr("Gick inte: ") + r.reason);
    }
    else if (d.rejectProposal) { await post("proposals/reject", { id: d.rejectProposal }); toast(tr("Avböjt")); }
    else if (d.pairYes || d.pairNo) {
      // The owner's answer to the phone that asks. It names the pairing it was shown: an answer to one that no longer waits is an answer to nothing.
      const yes = !!d.pairYes;
      const r = await post("remote/answer", yes && d.device !== undefined ? { id: d.pairYes, yes, device: d.device === "1" } : { id: d.pairYes || d.pairNo, yes });
      toast(r.error ? tr("Gick inte: ") + trServer(r.error) : !r.ok ? tr("Den frågan gäller inte längre") : tr(yes ? "Telefonen är ansluten" : "Telefonen släpptes inte in"));
    }
    else if (d.phoneDevice) {
      // docs/CLOUD.md §10.2, remote/device: off takes the phone off the card, with a new vault key.
      const on = d.on === "1";
      const r = await post("remote/device", { dap_id: d.phoneDevice, on });
      toast(r.error ? tr("Gick inte: ") + trServer(r.error) : tr(on ? "Telefonen fungerar även när datorn är av" : "Telefonen fungerar bara när datorn är på"));
    }
    else if (d.succeed || d.succeedNo) {
      // docs/CLOUD.md §11.8, friends/succeed: Godta moves the friend to the new address (the standing yes off); Nej changes nothing.
      const r = await post("friends/succeed", { dap_id: d.succeed || d.succeedNo, yes: !!d.succeed });
      toast(r.error ? tr("Gick inte: ") + trServer(r.error) : tr(d.succeed ? "Vännen har sin nya adress" : "Ingenting ändrades"));
    }
    else if (d.again || d.againNo) {
      const r = await post("friends/again", { dap_id: d.again || d.againNo, yes: !!d.again });
      toast(r.error ? tr("Gick inte: ") + trServer(r.error) : tr(d.again ? "Vänförfrågan skickad" : "OK"));
    }
    else if (d.successor || d.successorNone) {
      // docs/CLOUD.md §11.8, deputy/successor: a device named, or none.
      const r = await post("deputy/successor", { dap_id: d.successor || null });
      toast(r.error ? tr("Gick inte: ") + trServer(r.error) : tr(d.successor ? "Den här telefonen får ta över om datorn försvinner" : "Ingen telefon tar över om datorn försvinner"));
    }
    else if (d.phoneRemove) { removeAsk = d.phoneRemove; } // the first press only asks
    else if (d.phoneRemoveNo) { removeAsk = null; }
    else if (d.phoneRemoveYes) {
      removeAsk = null;
      const r = await post("remote/remove", { dap_id: d.phoneRemoveYes });
      toast(r.error ? tr("Gick inte: ") + trServer(r.error) : tr(r.ok ? "Telefonen är borttagen" : "Telefonen var redan borttagen"));
    }
    else return;
    refresh();
  });

  // ---- the code to show: a real QR code, scanned in person by the other owner's app (§5) ----
  function drawQr(text, canvas) {
    const qr = qrcode(0, "M"); // type 0: smallest version that fits
    qr.addData(text);
    qr.make();
    const n = qr.getModuleCount(), cell = 6, quiet = 4;
    canvas.width = canvas.height = (n + quiet * 2) * cell;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#000";
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) ctx.fillRect((c + quiet) * cell, (r + quiet) * cell, cell, cell);
    return n;
  }
  // ---- the owner's address, to send to the other person ----
  function copyFallback(text) {
    const a = document.createElement("textarea");
    a.value = text; a.style.position = "fixed"; a.style.opacity = "0";
    document.body.appendChild(a); a.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
    document.body.removeChild(a);
    return ok;
  }
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text).then(() => true, () => copyFallback(text));
    return Promise.resolve(copyFallback(text));
  }
  $("copyClaudeBtn").onclick = () => copyText($("claudeCfg").textContent).then((ok) => toast(tr(ok ? "Kopierat. Klistra in i Claude Desktop." : "Markera raderna och kopiera dem själv")));
  $("copyCodexBtn").onclick = () => copyText($("codexCfg").textContent).then((ok) => toast(tr(ok ? "Kopierat. Klistra in i ~/.codex/config.toml." : "Markera raderna och kopiera dem själv")));
  // ---- Connect a phone: the agent makes a code that works once, for five minutes; it is drawn here and nowhere else ----
  $("remotePairBtn").onclick = async () => {
    const r = await post("remote/pair");
    if (!r.ok) return toast(tr("Gick inte: ") + trServer(r.error));
    drawQr(r.code, $("remoteCanvas"));
    remoteCode = { expires_at: r.expires_at, made: Date.now() };
    refresh();
  };
  $("remoteCancelBtn").onclick = async () => {
    remoteCode = null;
    $("remotePair").hidden = true;
    const r = await post("remote/cancel"); // the agent forgets the code: nobody can use it from now on
    toast(r.ok ? tr("Koden är tillbakatagen") : tr("Gick inte: ") + trServer(r.error));
    refresh();
  };
  // ---- The two settings of the computer itself: keep it awake while DAP-Share runs, start DAP-Share at login ----
  $("awakeBtn").onclick = async () => {
    const now = state && state.me.computer && state.me.computer.keep_awake;
    const r = await post("awake", { on: !(now && now.on) });
    if (!r.ok) toast(tr("Gick inte: ") + trServer(r.error));
    refresh();
  };
  $("loginBtn").onclick = async () => {
    const now = state && state.me.computer && state.me.computer.start_at_login;
    const r = await post("login", { on: !(now && now.on) });
    if (!r.ok) toast(tr("Gick inte: ") + trServer(r.error));
    refresh();
  };
  $("interestsIn").oninput = () => { $("interestsIn").dataset.dirty = "1"; };
  $("interestsBtn").onclick = async () => {
    const r = await post("interests", { text: $("interestsIn").value });
    delete $("interestsIn").dataset.dirty;
    toast(r.ok ? tr("Sparat. Dina vänner får det vid nästa möte.") : tr("Gick inte: ") + r.error);
    refresh();
  };
  $("readLibIn").onchange = async () => {
    const r = await post("advisor", { read_library: $("readLibIn").checked });
    toast(r.ok ? tr("Sparat") : tr("Gick inte: ") + r.error);
    refresh();
  };
  $("levelIn").onchange = async () => {
    const v = $("levelIn").value;
    const r = await post("advisor", { level: v === "off" ? null : Number(v) });
    toast(r.ok ? tr(v === "off" ? "AI-agenten är avstängd" : "Sparat") : tr("Gick inte: ") + r.error);
    refresh();
  };
  $("copyBtn").onclick = () => { if (state) copyText(state.me.dap_id).then((ok) => toast(tr(ok ? "Adressen är kopierad" : "Markera adressen och kopiera den själv"))); };

  $("tokenBtn").onclick = async () => {
    const t = await post("token");
    if (!t || t.error || !t.token) { toast(tr("Gick inte: ") + trServer(t && t.error)); return; }
    const text = JSON.stringify(t);
    drawQr(text, $("qrCanvas"));
    $("qrBox").hidden = false;
    $("tokenBtn").textContent = tr("Visa en ny kod");
    $("qr").hidden = false; $("qr").textContent = text;
    $("qrUntil").textContent = tr("Gäller en gång, till {t}. Visa den för personen framför dig.", { t: when(t.expires_at) }) + (t.relay ? tr(" Koden bär reläadressen: det går även om ni är på olika nät.") : "");
  };

  // ---- the camera: BarcodeDetector where the browser has it, jsQR everywhere else ----
  function decodeFrame(imageData) {
    const r = jsQR(imageData.data, imageData.width, imageData.height, { inversionAttempts: "dontInvert" });
    return r ? r.data : null;
  }
  async function decodeWithDetector(detector, source) {
    const codes = await detector.detect(source);
    return codes.length ? codes[0].rawValue : null;
  }
  let scanStop = null;
  let scanTo = null; // who gets the text of the code that is scanned next; null: this screen, for a meeting
  const scanned = (text) => { const to = scanTo; scanTo = null; return to ? to(text) : onScanned(text); };
  // startScan(): a meeting code for this screen. startScan(fn): the text goes to fn instead.
  async function startScan(onText) {
    scanTo = typeof onText === "function" ? onText : null;
    if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) { $("scanPhoto").value = ""; return $("scanPhoto").click(); }
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false }); }
    catch (e) { return toast(tr("Kameran gick inte att öppna: ") + e.message); }
    const video = $("video"); video.srcObject = stream; await video.play();
    $("scanner").style.display = "flex";
    const detector = "BarcodeDetector" in window ? new BarcodeDetector({ formats: ["qr_code"] }) : null;
    const canvas = document.createElement("canvas"); const ctx = canvas.getContext("2d", { willReadFrequently: true });
    let running = true;
    scanStop = () => { running = false; stream.getTracks().forEach((t) => t.stop()); $("scanner").style.display = "none"; scanStop = null; };
    const tick = async () => {
      if (!running) return;
      if (video.readyState >= 2) {
        let text = null;
        try {
          if (detector) text = await decodeWithDetector(detector, video);
          else { canvas.width = video.videoWidth; canvas.height = video.videoHeight; ctx.drawImage(video, 0, 0); text = decodeFrame(ctx.getImageData(0, 0, canvas.width, canvas.height)); }
        } catch {}
        if (text) { scanStop(); return scanned(text); }
      }
      setTimeout(tick, 150);
    };
    tick();
  }
  function onScanned(text) {
    let qr;
    try { qr = JSON.parse(text); } catch { return toast(tr("Det var ingen DAP-kod")); }
    if (!qr.dap_id || !qr.token) return toast(tr("Det var ingen DAP-kod"));
    $("qrIn").value = text;
    toast(tr("Kod skannad: möter {id} …", { id: qr.dap_id.slice(-6) }));
    meet({ qr });
  }
  $("scanBtn").onclick = () => startScan();
  // A photo of the code: drawn onto a canvas (scaled down, so a phone's large picture reads quickly) and read by jsQR.
  $("scanPhoto").onchange = () => {
    const f = $("scanPhoto").files && $("scanPhoto").files[0];
    if (!f) return;
    const img = new Image();
    const url = URL.createObjectURL(f);
    img.onload = () => {
      const scale = Math.min(1, 1200 / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
      const ctx = c.getContext("2d");
      ctx.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      const r = jsQR(ctx.getImageData(0, 0, c.width, c.height).data, c.width, c.height, { inversionAttempts: "attemptBoth" });
      if (r && r.data) scanned(r.data); else toast(tr("Ingen kod syntes på bilden. Försök igen, närmare och rakt framifrån."));
    };
    img.onerror = () => { URL.revokeObjectURL(url); toast(tr("Bilden gick inte att läsa")); };
    img.src = url;
  };
  $("scanClose").onclick = () => scanStop && scanStop();
  window.dapShareTest = { drawQr, decodeFrame, onScanned }; // for the browser test

  async function meet(extra) {
    const body = { ...extra };
    // The checkbox of the view the meeting comes from: Add a friend (a scanned code, somebody nearby) or Fetch with a code.
    const fromMeet = !!(body.qr || body.nearby);
    delete body.nearby;
    if ($("codeIn").value) body.code = $("codeIn").value;
    if ($("ctxIn").value) body.context = $("ctxIn").value;
    if (fromMeet ? $("friendIn2").checked : $("friendIn").checked) body.friendRequest = true;
    $("meetBtn").disabled = true;
    busy(extra.qr || extra.dap_id ? tr("möter {id} …", { id: String(or(extra.qr && extra.qr.dap_id, extra.dap_id)).slice(-6) }) : tr("möter …"));
    try {
      const r = await post("meet", body);
      if (r.error) return toast(tr("Mötet misslyckades: ") + r.error);
      if (r.received.length && view !== "waiting") go("waiting"); // what arrived waits there
      toast(tr("Möte med {name}", { name: r.peer.display_name }) + (r.via === "relay" ? tr(" (via relä)") : "") + tr(": tog emot {a}, erbjöd {b}", { a: r.received.length, b: r.offered.length }) + (r.friend_request ? tr(", vänförfrågan {s}", { s: r.friend_request }) : ""));
    } finally { busy(null); $("meetBtn").disabled = false; refresh(); }
  }
  $("meetQrBtn").onclick = () => $("meetBtn").onclick();
  $("meetBtn").onclick = () => {
    const qr = $("qrIn").value.trim();
    if (qr) { try { return meet({ qr: JSON.parse(qr) }); } catch { return toast(tr("Koden gick inte att läsa")); } }
    if (state && state.me.can_meet && $("dapIn").value.trim()) return meet({ dap_id: $("dapIn").value.trim() }); // through the page's own door (docs/CLOUD.md §11.3)
    if ($("hostIn").value.trim()) return meet({ host: $("hostIn").value.trim(), port: Number($("portIn").value) });
    if ($("relayIn").value.trim() && $("dapIn").value.trim()) { const [host, port] = $("relayIn").value.trim().split(":"); return meet({ relay: { host, port: Number(port) }, dap_id: $("dapIn").value.trim() }); }
    if ($("relayIn").value.trim()) return toast(tr("Ange den andras dap:crypto:… bredvid reläet"));
    toast(tr("Fyll i den andras adress, en dator på nätverket eller en skannad kod"));
  };
  // An address typed in under Add a friend: a meeting through the owner's own relay, with a friend request.
  $("addFriendBtn").onclick = async () => {
    const dap_id = $("addrIn").value.trim();
    if (!dap_id) return toast(tr("Skriv den andras adress, dap:crypto:…"));
    if (state && state.me.can_meet) {
      // docs/CLOUD.md §11.3: the owner's page asks now, and again every 90 seconds while it is open.
      busy(tr("skickar vänförfrågan …"));
      try {
        const r = await post("friends/ask", { dap_id, display_name: null });
        if (!r || r.error) toast(tr("Gick inte: ") + trServer(r && r.error));
        else toast(tr(r.friend_request === "accepted" ? "Ni är vänner nu" : r.later ? "Förfrågan skickas när de är online" : "Vänförfrågan skickad"));
      } finally { busy(null); }
      $("addrIn").value = "";
      return refresh();
    }
    if (state && state.me.device) {
      // docs/CLOUD.md §10.12: the `ask` decision; the computer sends the request when it answers again.
      const r = await post("friends/ask", { dap_id, display_name: null });
      toast(r && r.ok ? tr("Förfrågan skickas när de är online") : tr("Gick inte: ") + trServer(r && r.error));
      $("addrIn").value = "";
      return refresh();
    }
    const relay = state && state.me.relay ? state.me.relay.relay : null;
    if (!relay) return toast(tr("inget relä: möten över internet går inte"));
    return meet({ relay: { host: relay.host, port: relay.port }, dap_id, friendRequest: true });
  };

  async function nearby() {
    try {
      const { agents } = await api("GET", "nearby");
      $("nearbyBox").hidden = !agents.length; // the heading is there only while somebody is nearby
      $("nearby").className = agents.length ? "" : "empty";
      $("nearby").innerHTML = agents.length ? agents.map((a) => `<div class="meeting"><div><b>${esc(a.display_name)}</b> <span class="small">${esc(a.host)}:${esc(a.port)}</span><div class="mono">${esc(a.dap_id)}</div></div><button class="quiet" data-meet-nearby='${esc(JSON.stringify(a))}'>${esc(tr("Mötas"))}</button></div>`).join("") : esc(tr("Ingen annan agent syns på det här nätverket just nu."));
    } catch { $("nearby").textContent = tr("kunde inte söka"); }
  }
  // What a page around this screen may use (the page at /remote/, docs/REMOTE.md §5): the screen's own
  // words, messages, scanner and drawing, so that it looks and speaks like the screen it carries.
  window.dapShare = { api, tr, trServer, toast, busy, refresh, go, drawQr, startScan };

  // The state is asked for every other second, and never twice at once: a slow answer (a line
  // over the mobile network) is waited for, up to 20 seconds, before the next question.
  let pollAt = 0;
  function poll() {
    const t = Date.now();
    if (pollAt && t - pollAt < 20000) return;
    pollAt = t;
    const done = () => { if (pollAt === t) pollAt = 0; };
    refresh().then(done, done);
  }
  refresh().then(() => { const h = location.hash.slice(1); if (h && VIEWS.indexOf(h) > 0) go(h); });
  // Through another door than http (the owner's phone) every question waits for the one before it:
  // there the screen asks who is nearby and what is in the folder only when that view is in front.
  if (!TRANSPORT) nearby();
  folder();
  setInterval(poll, 2000);
  // (Never on a device: it has no network to look in, and the page would answer 403, docs/CLOUD.md §10.12.)
  setInterval(() => { if (!(state && state.me && state.me.device) && (!TRANSPORT || view === "meet" || view === "friends")) nearby(); }, 15000);
  setInterval(() => { if (!TRANSPORT || !folderSeen || view === "send") folder(); }, 5000);
