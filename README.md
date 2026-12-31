# Daikin Card

A Home Assistant card for one air conditioner. It's a slim row when the unit is off, and opens out when it's on.

![The card when off, heating, counting down with a door open, and showing its history](preview.png)

It follows your theme's colours. It was made for a Daikin connected over MQTT, and works from the standard `climate` entity, so other units that report the same modes should work too.

## Install

1. In HACS, open **⋮ > Custom repositories** and add `https://github.com/chrisgamblen/daikin-card` with the type **Dashboard**.
2. Install **Daikin Card** and reload the page.
3. Add the card:

```yaml
type: custom:daikin-card
entity: climate.living_room_air_con
```

## Options

| Option | What it does |
|---|---|
| `entity` | The air con's `climate` entity. Required. |
| `name` | The title. Default: `Air con`. |
| `room` | A temperature sensor for the room. Without it, the card uses the unit's own reading, which can be a few degrees warm while heating. |
| `energy` | Energy used today. Found by itself if it's on the same device and its id contains "daily" or "today". Otherwise make one with a daily [utility meter](https://www.home-assistant.io/integrations/utility_meter/). |
| `power` | Live power, in W or kW. Found by itself if it's on the same device. |
| `max_power` | The power, in W, that fills the "working" bar. Default: `2000`. |
| `max_temp` | The top of the temperature scale. Default: `28`, or the unit's own limit if that's lower. If the target is already higher, the scale stretches to the unit's limit. |
| `fan` | The fan's real speed, shown by the bars while the fan is on Auto. Found by itself if it's on the same device. |
| `max_fan` | The fan speed that lights all five bars. Default: `24` for a sensor in Hz. Needed for other units, such as rpm. |
| `rate` | The price of electricity per kWh, in pence or pounds. Adds the cost per hour. |
| `door` | A door or window sensor. The card warns when it's open while the unit runs. |
| `timer` | The timer behind the door countdown, below. |

## Door countdown

The card can show a countdown when a door is left open, with a **Keep on** button to cancel it. Home Assistant does the work, so it runs with every dashboard closed. Copy the timer and three automations from [examples/door-countdown.yaml](examples/door-countdown.yaml), and give the card `door` and `timer`.

**Keep on** lasts until the door is next opened, or the air con is next turned on.

## Good to know

- The target changes only when you drag the dot, so a tap or a scroll can't move it by accident.
- Tap the fan button to step through the speeds. Only the one you stop on is sent.
- Hover over the history chart, or slide a finger along it, for the time, temperature and energy at that point. Energy is per hour.
- Tap the energy figure for the last 14 days, or anywhere else on the top row for today.

## Tests

`node test/run.js` runs the card against a simulated air con. It needs [Playwright](https://playwright.dev).
