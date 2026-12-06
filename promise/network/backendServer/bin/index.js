#! /usr/bin/env node



const Server = require('../index.js')

const server = new Server({port: 3001})

server.start()