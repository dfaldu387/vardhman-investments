module.exports = {
  apps: [
    {
      name: "vardhman-investments",
      script: "node_modules/.bin/next",
      args: "start -p 3003",
      cwd: "/var/www/html/vardhman-investments",
      env: {
        NODE_ENV: "production",
        PORT: "3003",
      },
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: "500M",
    },
  ],
};
