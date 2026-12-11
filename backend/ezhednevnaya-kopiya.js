const { snyatEzhednevnuyu } = require('./marshruty/rezervnaya');

snyatEzhednevnuyu(true)
  .then(() => {
    console.log('Ежедневная копия проверена');
    process.exit(0);
  })
  .catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
