# Production Dockerfile for Feed Watchers UI (Nginx)
FROM nginx:alpine
COPY apps/feed-watchers/nginx.conf /etc/nginx/conf.d/default.conf
COPY apps/feed-watchers/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
