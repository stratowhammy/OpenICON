console.log('This is a bad plugin that throws an error on load.');
throw new Error('Crash on initialization');
module.exports = {};
