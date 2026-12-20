export class GameComponent {
    update(_gameTime) { }
}
export class DrawableGameComponent extends GameComponent {
    loadContent() { }
    draw(_gameTime) { }
}
export class GameComponentCollection {
    items = [];
    get count() { return this.items.length; }
    get(index) {
        const component = this.items[index];
        if (component === undefined) {
            throw new RangeError("Component index is outside the collection.");
        }
        return component;
    }
    add(component) {
        this.items.push(component);
    }
    update(gameTime) {
        const count = this.items.length;
        for (let index = 0; index < count; index += 1) {
            this.items[index].update(gameTime);
        }
    }
    draw(gameTime) {
        const count = this.items.length;
        for (let index = 0; index < count; index += 1) {
            const component = this.items[index];
            if (component instanceof DrawableGameComponent) {
                component.draw(gameTime);
            }
        }
    }
}
