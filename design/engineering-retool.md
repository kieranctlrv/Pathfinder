# Engineering and parts retool (proposal, not built)

Mockup: `design/engineering-mockup.html`. Sample parts and numbers. Nothing here is in the game until Kieran approves it.

## The idea
One Engineering screen: the ship as a pixel cutaway, every part visible in its place, spares beside it, power drawn on the ship. Fitting a part is an event: clamps open, the old part lifts out, the new one drops in, sparks, power reaches it, and the ship itself changes (engine fire, shield field, plating). Parts of the same team link up and give a bonus at 2 and 3.

## 23 slots become 12
| New slot | Takes over from | Department |
| --- | --- | --- |
| Drive | Engine core, fold coil | Operations |
| Thrusters | Manoeuvring thrusters | Operations |
| Cargo bay | Cargo bay, fuel tank | Operations |
| Reactor | Reactor, capacitor, power coupling | Engineering |
| Shields | Shield generator, emitters, screen grid | Engineering |
| Plating | Hull plating | Engineering |
| Sensors | Sensor array, processor, jammer, comms suite | Science |
| Sickbay | Damage control, repair bay, med deck | Medical |
| Weapons 1 to 4 | Weapons 1 to 4 | Security |

## What it touches
| Part of the game | What has to change |
| --- | --- |
| Combat | Slot ids in run-core (coupling rules, sensor array fallback, knock-outs by arc). Team bonuses are new rules. Knock-outs hurt more with fewer slots, so their odds and recovery need setting again |
| Torpedoes | Still open. Launchers are parts, so settle it in this build |
| Power | The four channels and the 100 points stay. Part ceilings move to the 12 slots. Power stays a small edge in fights |
| Officers | Each department keeps at least one slot; orders and rank perks that name an old slot move to the new one. Security has only weapons, Medical only Sickbay |
| Map, scanning, folds | The per-part table in run-map (reach, scan time, turn time, fold speed) moves to Drive, Thrusters, Sensors |
| Loot, wrecks, shops, gates | Same places, new parts. Offers show the team and any link it would complete. Mk levels go; a part earns one upgrade, chosen from two |
| Cargo | Spares keep their spots in the hold; fitting is done in Engineering, with a FIT button leading there from loot and Cargo |
| Encounters | Three choices ask for a slot by name: thrusters (fine), jammer and comms suite (become Sensors) |
| Tactical and Home fights | Same icons on weapon buttons and knocked-out parts; links flash when they fire |
| Library, captain's log, milestones, end screen, tips, sounds | Read the new part list. The codex's old part entries retire |
| Saves | A saved Run from before cannot carry over; it is refused cleanly. The Service Record, crews and people stay |
| Test players | Must learn to build toward teams, then balance is measured again |

## Open questions
1. 12 slots instead of 23.
2. Torpedoes.
3. Whether parts can be swapped any time outside a fight (as now) or only at gates and shops. Recommended: any time.
