# trip-checklist

Simple offline-first packing checklist PWA. One screen: setup chips (nights, purpose, gender, activities) reactively expand/collapse checklist sections — toggle 🏊 Swim and the swim items appear instantly.

- 100% frontend, 100% offline (PWA shell + localStorage)
- Tick-state survives toggling sections on/off
- Quantities auto-scale with nights (underwear ×nights+1); phase-2 hook ready for a "laundry available" modifier
- Per-category add/remove of custom items
- Single active trip; "Start new trip" resets

Part of the [weekendcraft](https://github.com/weekendcraft) family: tax-calculator, price-compare, and their style playgrounds.

**Live:** https://weekendcraft.github.io/trip-checklist/
