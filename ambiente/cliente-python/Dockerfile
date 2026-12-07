# Cliente Python para as demos (SQL Injection, revogação com sessões simultâneas, isolamento)
FROM firebirdsql/firebird:5
RUN apt-get update && apt-get install -y --no-install-recommends python3 python3-pip \
 && pip3 install --break-system-packages firebird-driver \
 && rm -rf /var/lib/apt/lists/*
ENV FB_CLIENT_LIB=/opt/firebird/lib/libfbclient.so
ENTRYPOINT ["python3"]
