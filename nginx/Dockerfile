FROM nginx:alpine AS production
ARG FRONTEND_HOST=frontend
ARG BACKEND_HOST=backend
COPY nginx.conf /etc/nginx/nginx.conf
RUN sed -i \
    -e "s/server frontend:5173;/server ${FRONTEND_HOST}:5173;/" \
    -e "s/server backend:3000;/server ${BACKEND_HOST}:3000;/" \
    /etc/nginx/nginx.conf
EXPOSE 80

FROM production AS local
COPY prediccion.conf /etc/nginx/conf.d/tienda-prediccion.conf
