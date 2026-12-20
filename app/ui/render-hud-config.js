import { Color, Rectangle } from "@glooper/framework";
export const HUD_CONFIG = Object.freeze({
    font: "Fonts/TechDemoUiSnow.usefont", capacity: 8192, line: 20,
    // Solid white texel in the Snow atlas used for HUD panels and menu ornaments.
    white: new Rectangle(16, 16, 1, 1),
    cell: 16, channels: 4, cells: 2, dotRadius: 1.5, ringRadius: 5, ringThickness: 1.4, feather: .75, bottomMargin: 24,
    idle: new Color(.5, .5, .5, .5), focus: Color.white, promptBackground: Color.black,
    promptPaddingX: 8, promptPaddingY: 4,
});
