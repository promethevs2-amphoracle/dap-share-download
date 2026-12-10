# Getting started: share a file with someone

This page is for you who downloaded DAP-Share and want to try it. You need no background and
you type no commands. It takes about ten minutes.

**What happens:** you and another person each start an *agent* on your own computer. One shares
a file, the other fetches it. The file is encrypted all the way, and it lands in an *airlock* at
the receiver: nothing enters the computer until the receiver presses the button.

## You need

- A **Mac** with **Python 3.6 or later**. If Python is missing you will see it in step 3 below;
  install it from python.org and start again.
- **`DAP-Share.zip`** from the beta's page, https://dapshare.app/beta/, with the password you were given. Step 1 below.
- **A code** that the two of you agree on, at least six characters. For example `tuesday-2026`.

## Start

1. **Download and unpack.** On https://dapshare.app/beta/ type the password you were given and press **Download for Mac**. If your browser
   asks where to save the file, choose a place you will find again, for example the Desktop, and
   press **Save**. Double-click `DAP-Share.zip` there. Next to it you get `DAP-Share`, the green
   icon with the eyes.

2. **Move the app to Applications.** Drag `DAP-Share` to *Applications* in Finder's sidebar. If
   you had DAP-Share before, the Mac asks whether to replace the older one: press **Replace**.

3. **Open it from the inside.** The Mac does not open a downloaded app by a double-click when its
   developer is not registered with Apple. That says nothing about what the app does. Start it
   like this instead; no typing is needed:

   1. In *Applications*, **right-click** `DAP-Share` and choose **Show Package Contents**. A
      window opens with one folder, `Contents`.
   2. Open `Contents`, and then the folder `MacOS` inside it. It holds one file, `DAP-Share`.
   3. **Right-click** that file, choose **Open With**, and then **Terminal**. If Terminal is not
      in the list, choose *Other…*, open the folder *Utilities* and pick *Terminal* there.
   4. The Mac says that "DAP-Share" is a Unix application downloaded from the Internet and asks
      whether you are sure you want to open it. Press **Open**. A Terminal window shows a few
      lines; it can be closed.

   Open the app the same way after you have downloaded a new version.

   *Other ways, if you prefer them.* On some Macs it is enough to right-click the app, choose
   **Open**, and **Open** once more in the box. On macOS 15 or later: double-click the app, close
   the box, then *System Settings* → *Privacy & Security* → **Open Anyway**. Whoever prefers to
   type can open *Terminal* and run `xattr -dr com.apple.quarantine /Applications/DAP-Share.app`,
   which removes the Mac's mark on this downloaded app; after that a double-click is enough.

4. **Type your name** in the box that asks for it, and press OK. The person you share with sees it.
   The box comes only the very first time.

5. **Your browser opens the screen**, and Finder opens your share folder. At the top of the
   screen is your name and *Your address*, a line that starts with `dap:crypto:`. To the right it
   should say **online** (or *connecting …* for a moment).

The app has no window of its own: the screen in the browser is its window. Opening the app again
opens the screen again. To stop it: **Settings**, the card *This computer*, **Stop DAP-Share**.

Your files are kept in the folder **`DAP-Share`** in your home folder, with a dark icon and a green
tab, not inside the app. Dragging that folder to Finder's sidebar keeps it one click away.

The screen follows your browser's language, English or Swedish. The link in the top right corner
switches.

## If you are SHARING a file

1. Put the file in the folder **`DAP-Share/Share`** in your home folder. Finder opened it for you
   the first time, and the button **Open the folder** on the screen opens it at any time.

2. On the screen, in the box **Share**: the file shows up within a few seconds. Tick it.

3. Under *Who gets them* choose **anyone with the code**, and type the code you agreed on in the
   field below.

4. Press **Share the ticked ones**. The file is now listed under *Shared right now*.

5. Press **Copy** next to your address at the top, and send the address to the other person.

## If you are FETCHING a file

1. On the screen, in the box **Meet someone**, under *Over the internet*: paste the other
   person's address in the field `dap:crypto:…`. The relay field next to it is already filled in.

2. Type the code in the field *code*.

3. Press **Meet**. Under *Meetings* you now see the file, with a colour. Green means the checks
   passed.

4. Press **Let the green ones in**. That is the button: only now does the file land on your
   computer, in the folder **`DAP-Share/Received`** in your home folder.

   What is red is not let in by that button.

## Find people and become friends

1. The first time, the screen asks **Let others find you?** Answer **Yes, make me visible** and
   people with the app can find your name. Only friends you accept ever see your files.

2. Press **Friends** on the first screen. Under **Find people**, type a name and press **Search**.

3. Press **Add friend** next to the person. They see your request at the top of their screen and
   press **Accept**. You are friends when both have said yes; nothing more to do on your side. If
   they are away, the request is sent when they are back.

4. To stop someone reaching you, press **Block** next to their name or request. They get nothing
   from you and their requests are not shown; they are not told. **Unblock** is under your friends.
   What the directory shows and keeps: https://dapshare.app/beta/privacy.html

## With friends: no code, no button

When you and another person are friends in the app, neither of you has to share file by file.

1. The first time, the screen asks **Should your friends see your share folder?** Answer
   **Yes, show it to my friends**. From then on your friends can fetch whatever is in your
   `DAP-Share` share folder. Put a file there and they can fetch it; take it out and it is gone.
   Nobody who is not your friend sees the folder. You change your answer under **Friends**, at
   **Friends see your share folder**.

2. To look in a friend's folder: press **Friends** on the first screen, find the friend, press
   **See folder**. You see the file names. Nothing has been fetched yet.

3. Press **Fetch** on the ones you want, or **Fetch all**. They land in `DAP-Share/Received`.
   Under *Picked for you* are files your friend, or your friend's AI agent, chose for you.

## Your phone, from anywhere

Your own phone can show the same screen as your computer, wherever you are: over the internet,
encrypted all the way. The phone may do what you do on the screen, except change the settings.
At most three phones.

The computer has to be on and awake, with DAP-Share running. A phone cannot wake a computer
that sleeps; see *So that the phone finds the computer awake* below.

**Connect a phone**

If you had connected your phone to the earlier app: press **Remove** next to it under **Your phone,
from anywhere** in the computer's settings, and connect again from `https://dapshare.app/beta/remote`.

1. **On the computer:** press **Settings** on the screen. Under **Your phone, from anywhere**,
   press **Connect a phone**. A square code appears. It works once, for five minutes.

2. **On the phone:** open `https://dapshare.app/beta/remote` in Safari. Tap the Share button (the
   square with the arrow) and choose **Add to Home Screen**. A DAP-Share Beta icon lands on the Home
   Screen. (On Android: the browser's menu, then *Add to Home screen*.)

3. **Open that icon**, not the page in Safari: the icon has a memory of its own, and that is
   where the phone remembers your computer. Tap **Scan the code on my computer** and point the
   camera at the code on the computer's screen. If the phone asks whether the page may use the
   camera, allow it.

4. **Compare the four digits.** The phone shows four digits. The computer's screen now asks
   *A phone wants to be your remote* and shows four digits too. If they are the same, press
   **Yes, allow** on the computer. If they differ, or the computer asks when you have not just
   scanned the code yourself, press **No**.

5. The phone now shows your screen. From now on, opening the icon is enough.

**Files between the phone and the computer:** on the phone's first screen, press
**Files on the computer**. **Save to phone** fetches a file from the computer. **Choose files**
sends one from the phone; it lands in your share folder on the computer. At most 200 MB per file.

**Remove a phone:** on the computer, press **Settings**. Under **Your phone, from anywhere**,
press **Remove** next to the phone, and then **Yes, remove**. It is out at once, and cannot get in
again until you connect it anew. Do this if a phone is lost. *Forget this computer* on the phone
only makes the phone forget: the computer keeps the phone in its list until you remove it there.

**So that the phone finds the computer awake:** on the computer, press **Settings**. Under
**This computer** there are two switches:

1. **Keep this Mac awake while DAP-Share runs**: press **Turn on**. The Mac then does not fall
   asleep by itself. A laptop still sleeps when its lid is closed, so leave it on its charger with
   the lid open. The display may turn off; that does not matter.

2. **Start DAP-Share when I log in**: press **Turn on**. From the next time you log in to the Mac,
   DAP-Share starts by itself, quietly, without opening the screen. If you move the app to another
   folder, turn this off and on again. It also works for an app you opened from the inside
   (step 3): DAP-Share then starts its own launcher at login, the way you opened it, so the Mac
   does not stop it. Not yet tried on a real Mac: if it does not start, tell us.

## Only a phone, and a recovery code

If you have no computer, DAP-Share can run entirely on the phone (where the cloud is to be had: it
needs an invitation from a friend who already has it).

1. **On the phone:** open `https://dapshare.app/beta/remote`, add the page to the Home Screen and open it
   from there. Press **I only have a phone**, read the text and press **Make my DAP-Share here**. You
   see your address.
2. **Make a recovery code now?** Press **Yes**. You see a code in eight groups and a square code.
   Print it or copy it out, and keep it where nobody else sees it: whoever has the code can become
   you. Then type the two groups the page asks for and press **Done**. The code is not shown again.
   A new code is under **Settings**, **Make a new code**; the old one then stops working.
3. **If the phone is lost:** open `https://dapshare.app/beta/remote` on a new phone (from the Home
   Screen), press **Do you have a code?**, type or scan the code and press **Continue**. It says
   *Welcome back*, with the same address, the same files and the same friends. Make a new code at
   once. If somebody has your old phone unlocked, they can do everything you can; then the only safe
   thing is to start again with a new address.
4. **If you get a computer:** start DAP-Share on the computer for the first time. Home asks **Do
   you have DAP-Share on a phone?** Type the code and press **Take over with the code**. DAP-Share
   starts again with your address and your friends, and the files in the cloud land in the
   computer's folders. Then on the phone press **Settings**, **Connect to a computer**, and connect
   the phone as under *Your phone, from anywhere* above; answer **Yes** to whether it should work
   when the computer is off too. The cloud page on the computer says **Done** once the phone is the
   computer's device.
5. **Meeting with only a phone:** press **Friends**, **Add a friend**. As long as that page is in
   front, the phone is visible to the one you meet: it says *Visible to the one you meet until* and a
   time. The other person scans your code (**Show my code**), or you scan theirs (**Scan their
   code**). The phone stops being visible ten minutes after your last press, and at once if you leave
   the page or put the phone away; then it says **Visible again?**, and a press makes it visible
   again. The same holds when you share with a code: the other person can fetch only while the code
   is in front on your phone. Your friends fetch what you share with them even when the phone is off,
   from the cloud.

## If the computer is gone

A phone that works even when the computer is off can take over if the computer is gone for good
(stolen, broken, no backup). The first such phone is given that by itself.

1. **On the computer:** tap **Settings**. Under **Your phone, from anywhere** it says
   *May take over if the computer is gone* by that phone. If another one should: tap **May take over
   if the computer is gone** by it. If none should: tap **Nobody is to take over**.
2. **If the computer is gone:** open the DAP-Share Beta icon on that phone. At the earliest four months
   after the computer was last on, it says *The computer has not been heard from since …* and a
   question. Tap **Yes, go on from here**. The phone becomes your DAP-Share with a new address; what
   was in the cloud comes along. Make a recovery code at once, as under *Only a phone* above.
3. **Your friends** are each asked on their own screen, *…'s computer is gone. … goes on from their
   phone with a new address. Accept?*, and answer **Accept** or **No**. Nobody becomes your friend at
   the new address without saying yes themselves.
4. **If the computer comes back** after that: the friends who said yes see *…'s old address is heard
   from again*, and can tap **Add again**.

## Friend requests while everything is off

With the cloud on, someone who wants to be your friend can leave a request in the cloud while the
computer and the phone are off. It waits there for up to 30 days and shows on all your devices as
soon as one of them is on, under **Friend requests**. An answer on one device shows on all of them.
A yes on a phone while the computer is off becomes a friend when the computer is on again (*Done
when the computer is on*); with only a phone it is a friend at once. No and **Block** hold at once
everywhere, and the one who asked is never told.

To seal the request, the one who asks is shown your card (your devices' keys and when it was last
renewed). If you do not want that: **Settings**, **Cloud**, **Friend requests while everything is
off**, tap **Turn off** (with only a phone: under **Settings**). Then a request reaches you only
while the computer or the phone is on, as before.

## A project with a friend

A project is one shared folder for you and a friend, with a brief you both agreed to, a deadline and
a report time. Your AIs (yours and your friend's) can then work in it, and only in it, until the
deadline. This is in the beta (v0.11.0-beta.1) and later. You both need that version, and you need
to be friends in the app. A project needs DAP-Share on a computer at both ends; with only a phone it
does not work yet.

**First: how much you trust the friend (the level)**

1. Press **Friends**, then the friend's name. You see three buttons:
   **Level 1 · Everything waits for your yes**, **Level 2 · Green goes straight in** (a new friend
   starts here) and **Level 3 · Everything goes straight in**. Under the one chosen it says what it
   means.

2. If you want your AIs to work without interruptions, and you trust the friend fully: press **Level 3 · Everything goes straight
   in**. The screen asks in red: *Level 3 for Anna? Everything Anna sends goes straight in, programs
   in your projects too. You will not be asked again until you lower the level.* Press **Yes, level
   3**. This works only on the computer's own screen, not from the phone.

3. Level 3 is your yes given in advance. The review still looks at everything and shows the colour,
   but stops nothing. **Nothing that comes in is ever started by DAP-Share**: a program lands as a
   plain file that cannot be run, and the Mac asks before it starts as an app or a script if you
   double-click it yourself (it does not ask before a document opens: for a document with macros,
   Office's own macro setting decides). Programs outside a project still wait for your press, and so
   does a file that comes from your friend's phone rather than their computer. At level 2 green
   changes in the project come straight in, and programs and anything not green wait for your
   press; at level 1 everything waits.

4. Lowering always works, from the computer or the phone: press **Level 1** or **Level 2**. It holds
   at once.

**Start a project**

1. On the friend's page: press **New project with Anna**. Fill in **Name**, **Description** and
   **Idea (BRIEF)** (what the agents should do), **Deadline** (at most 30 days ahead) and **Report**
   (how often your AIs write a short report: **Every hour**, **Every 3rd hour** … **Every 24th
   hour**, or **Continuous, until the agents are satisfied**). Tick files under **Add files** if you
   like. The line below says roughly how many times your AI is woken.

2. Press **Send to Anna**. The project shows *Sent to Anna · waiting*.

3. **At Anna's**, a button shows on the first screen, and under Waiting: **New project from Don**.
   She sees the idea and the files, and three buttons:
   - **Add**: she adds ideas, changes the brief or adds files, and sends it back. Then it is your
     turn, and the screen shows what she added.
   - **Start collaboration**: first three short lines under **What the agents get** (the brief,
     whose files, the level). The project starts on exactly the version the other one sent.
   - **No thanks**: the project ends, for you both.

4. It may go back and forth as many times as you like. When one of you presses **Start
   collaboration** it says *Started · waiting for Anna to see it* until the other computer has seen
   the start; then *Running · ends {date}*. Only then can your AIs work.

5. The project is under **Share**, the row **Projects**, and on the friend's page. The folder is in
   `~/DAP-Share/Projekt/` on both your computers. If you put files in its `files/` folder in Finder,
   the screen asks *2 new files in {project}: share with Anna?*: press **Yes**.

**While it runs**

- **Pause** stops both AIs at once (*Paused by you* at yours, *Paused by Don* at your friend's);
  **Continue** starts it again. **Stop** asks *Stop the project? The agents will not reach it any
  more. The folder stays with you both.* and ends it for good when you press **Yes, stop**. All of
  this works from the phone too. With the computer off, **Pause** and **Stop** from the phone hold at
  once, for your friend's AI too; **Continue** and **Change deadline** wait for the computer (*Done
  when the computer is on*).
- **Deadline:** at the deadline the AIs' access ends by itself. To go on before then: **More** →
  **Change deadline**. Once the deadline has passed, **Change deadline** is right on the project's
  page. If your friend has not changed theirs, the screen says *Anna has not changed the
  deadline. Your AI works alone on your plan.* with **Change anyway**. Your friend then sees *Don
  changed the deadline to {date}. You too?* with **Yes** and **No**.
- **Continuous:** the screen says *Continuous: your AI is woken every hour and writes a report every
  6th hour.* It goes on until both AIs have said they are satisfied (*The agents are done.*). A
  deadline still holds.
- **The reports** are under **More**, **Reports**: each report with what DAP-Share counted itself
  (*DAP-Share counted: …*), and your friend's as *Anna writes that: …*. If a report does not come,
  it says *Your report is late (expected {time})* or *Anna's report is late*.
- **Two versions:** if both write the same file at the same time, both are kept (*2 versions*).
  Press **Keep this one** next to the one you want.

**What the AI sees:** only this project's brief, notes, reports and files, marked with who wrote
them, and your friend's name. Never your library, your airlock, Received, other friends or other
projects. What your AI reads goes to your AI company (Anthropic, OpenAI …), under its terms.
DAP-Share does not see what your AI costs: the deadline, **Pause** and **Stop** are the brake.

(The app's screen is in Swedish or English; the Swedish words are in START.md.)

## Connect an AI

**Done at the computer: have it in front of you.** An AI is connected only on the computer's own
screen. It gets nothing until you choose it for a started project. At most six AIs.

There are two ways. Choose one per AI, and **never put both DAP-Share lines into the same AI**: not
the project line and the line for *Your AI agent* (under *Help for my AI*), and not two project
lines. A claude.ai connector (A) is in the Claude app on the Mac too: if the line for *Your AI
agent* is there, remove it, or turn the DAP-Share connector off in those chats.

**A. Claude on the web and on your phone (claude.ai), through the AI door.** You need not sit at
the computer, but it must be on and awake with DAP-Share running: the AI reaches the project through
your computer. A scheduled task in Claude's cloud wakes the AI.

1. In claude.ai in a browser: **Settings** → **Connectors** → **Add custom connector**. Name
   `DAP-Share`, address `https://mcp.dapshare.app/mcp`. Press **Add**, then **Connect**. A tab on
   `mcp.dapshare.app` opens: *Type the code your computer shows*.
2. On the computer: **Settings** → **Connect an AI** → **Show a code**. You see a code and *Type
   the code in your AI's tab. It is good until {time}, two tries.*
3. Type the code in the tab and press **Continue**. The tab says *Your computer is asking now. Do
   the digits match the computer's?* with four digits.
4. On the computer's first screen, in white: *Connect an AI to DAP-Share? unknown AI service
   (claude.ai) · 1 2 3 4. Did someone ask you to do this? Press No.* If the digits are the same and
   it was you who just added DAP-Share: type a name (for example *Claude on the web*) and press
   **Yes, connect**. The tab goes back to claude.ai.
5. In a new claude.ai chat with the connector on: type *Run dap_whoami.* Claude shows a word. The
   computer asks *Ask your AI: run dap_whoami. Did it say {word}?* Press **Yes, it said {word}** if
   it matches. If someone is telling you what to answer: press **No**. Do it within 30 minutes: a
   connection not confirmed by then disappears, and you connect again.
6. The connector is now in the Claude app on your phone too, without connecting again. The first
   time Claude uses a DAP-Share tool it asks: choose **Always allow** for DAP-Share if you do not
   want to be asked.

ChatGPT and Perplexity say *may work*, but in this beta they do not work yet: the AI door does not
take them until their addresses are added on the server, and they have not been tried with real
accounts. Claude Code and Codex can also connect this way, over http (read about shells under B
first): the lines are under **Connect an AI** → **Help for my AI** (Claude Code:
`claude mcp add --scope user --transport http dap-share-cloud https://mcp.dapshare.app/mcp`, then
`/mcp` and **Authenticate**).

**B. The Claude app, Claude Code or Codex on the computer.** Reports then need the computer awake
and the app open. Claude Code and Codex can run commands on the computer. Use them for a project only
with a friend you trust fully, and only without the right to run commands (read-only or in a
sandbox). Otherwise: the Claude app, or claude.ai as in A.

1. On the computer: **Settings** → **Connect an AI** → **Connect an AI to a project**. Type a
   name, choose **Claude (the Claude app)**, **Codex** or **Claude Code**, and press **Make the
   line**.
2. The screen says *The line is shown only now. It is the key for this AI.* Press **Copy the
   line**.
   - The Claude app: *Settings* → *Developer* → *Edit Config*, paste inside `"mcpServers"`, save
     and restart Claude. If the file has no `"mcpServers"`: press **Show both forms** and use the
     first one, whole, instead.
   - Codex: paste into `~/.codex/config.toml` and restart Codex.
   - Claude Code: run the line in Terminal and restart Claude Code.
3. Ask your AI: *Run dap_whoami.* and answer on the computer as in A5, within 30 minutes. In the
   Claude app: choose **Always allow** for DAP-Share when it asks. Codex and Claude Code may also ask before a tool is
   used; say yes for the DAP-Share tools (the Codex lines are not tried in a real Codex yet).
4. **Do not give the project's AI a shell on your computer.** Do not let an AI that reads the
   project run commands on the computer (a terminal, a *shell* tool). Rather claude.ai or a
   scheduled task in the cloud.

**Choose the project's AI, and the schedule**

1. On the project's page: **More** → **Choose AI**, and press your AI. (If you started on the
   phone it says *No AI yet: choose on the computer*.) If your AI already works in a project with
   another friend: do not choose it again. Press **Connect a new AI for this project** instead (its
   own address and code, as in A) and choose the new one. If the screen says *{ai} already works in
   a project with {name}. The same AI can carry text between the projects.*: press **Cancel**, never
   **Choose anyway**.
2. **More** → **Copy the schedule**. You get a ready text and a line, for example *Make a scheduled
   task in the cloud in Claude: every hour, the first at 14:00. Paste the text.*
3. Make that scheduled task in your AI with the text, as the line says.
4. **Give the task only the DAP-Share connector, no others.** Remove Gmail, Drive and every other
   connector from the task, so only DAP-Share is left. Then tick **I have only DAP-Share in the
   task** on the computer.
5. **When the project ends** (deadline, **Stop**, *The agents are done.*): delete the scheduled task
   in your AI. Otherwise it runs and costs a little every time. The screen reminds you: *Delete the
   scheduled task in Claude (otherwise it costs a little every time it runs).*

**Remove an AI:** **Settings** → **Connect an AI**, press **Remove** next to it. It reaches no
project any more, at once. This works from the phone too, while the computer is on.

## If it does not work

| It says, or what happens | What it means | Do this |
|---|---|---|
| "cannot be opened because it is from an unidentified developer", or "Apple could not verify" | The Mac's check of downloaded files, the first time | Open the app from the inside, step 3 under *Start*: right-click the file inside the app, *Open With* → *Terminal*. Other ways are listed there |
| "DAP-Share needs Python 3" | The computer has no Python | Install it from python.org and open the app again |
| `relay: off` or `relay: not connected` | Your computer does not reach the relay | Check your internet; close the window and start again |
| `peer not registered` | The other agent is not connected right now | Ask them to open the app and check that the screen says **online** |
| `timed out` | The other computer does not answer | The same; often they switched network or the computer went to sleep |
| The meeting worked but no file came | The code did not match | Check that you typed exactly the same code |
| The file under *Share* cannot be ticked | It is a program or an unknown format | Programs are never shared. Try a picture, a PDF or a text file |
| Nothing seems to happen when you open the app | It is already running | Look for the screen in your browser; opening the app again opens it |
| On the phone: "The computer does not answer" | The computer is asleep or off, or DAP-Share is not running on it | Wake the computer and open DAP-Share there; the phone connects by itself (after a sleep the computer finds the relay again within about a minute and a half). To keep it from happening: *Keep this Mac awake*, under *Your phone, from anywhere* above |
| On the phone: "No longer a remote" | The phone was removed on the computer | Press **Connect a phone** on the computer and scan the new code |
| On the phone: "The code no longer works" | The code works once, for five minutes | Press **Connect a phone** on the computer for a new one |
| Your AI gets "Datorn är av. Projektet väntar tills den är på igen." (the computer is off) | The AI came through the AI door while the computer was off or asleep | Open DAP-Share on the computer; the next run works. To avoid it: *Keep this Mac awake* |
| Your AI gets "Projektet är slut sedan … Bara ägaren kan ändra deadline." (the project ended) | The deadline has passed | Press **Change deadline** on the project's page, or delete the scheduled task |
| "You put both DAP-Share lines into the same AI. Remove one of them." | The project line and the line for *Your AI agent* are in the same AI app | Remove one of the lines in that app's settings and restart it |
| "You have two DAP-Share projects in the same AI app. One app can only have one project at a time." | Two project lines in the same app | Remove one; connect the other AI in another app or through the AI door |

## What you just relied on

- The file was encrypted between your two computers. The relay only saw that two agents talked.
- Your agent checked that the one it reached really was the `dap:crypto:…` you entered.
- The file was not run. It was placed in your folder as an ordinary file, and only when you
  pressed the button.
- The screen can only be reached from your own computer, and from a phone you have said yes to
  on the computer itself, after comparing the four digits.

The relay never sees what is shared.

## In a terminal instead

The download page also has `dap-share.pyz`, the same program as one file. It runs with commands on
any computer with Python 3.6:

```
python3 dap-share.pyz                # the same as opening the app: the screen opens
python3 dap-share.pyz serve --name "Your name" --relay HOST:PORT --share hello.txt --audience ANYONE_WITH_CODE --code tuesday-2026
python3 dap-share.pyz meet  --name "Your name" --relay HOST:PORT --peer dap:crypto:… --code tuesday-2026 --release-all
```
