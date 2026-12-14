import Phaser from 'phaser';

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#1d2419',
  pixelArt: true,
  scale: { mode: Phaser.Scale.RESIZE, width: window.innerWidth, height: window.innerHeight },
  scene: {
    create(this: Phaser.Scene) {
      this.add.text(16, 16, 'Hometown Harvest', { fontFamily: 'monospace', fontSize: '20px', color: '#f4e9c8' });
    },
  },
});
