import sharp from 'sharp'

await sharp('public/icono.svg').resize(192, 192).png().toFile('public/icono-192.png')
await sharp('public/icono.svg').resize(512, 512).png().toFile('public/icono-512.png')
console.log('iconos generados')