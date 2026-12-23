"""Mojang 공식 서버 파일의 version.json에서 버전별 팩 형식 번호를 모아 index.html에 채웁니다.

서버 파일 전체를 받지 않고, 압축 목록과 version.json 부분만 골라 받습니다.
사용법: python3 fetch_formats.py
"""
import io
import json
import pathlib
import urllib.request
import zipfile
from concurrent.futures import ThreadPoolExecutor

MANIFEST = "https://piston-meta.mojang.com/mc/game/version_manifest_v2.json"
OLDEST = "2019-04-23"  # 1.14: version.json이 서버 파일에 처음 들어간 정식 버전


def get(url, headers=None):
    request = urllib.request.Request(url, headers=headers or {})
    with urllib.request.urlopen(request, timeout=30) as response:
        return response.read()


class RemoteFile(io.RawIOBase):
    """필요한 구간만 내려받는 읽기 전용 파일."""

    def __init__(self, url, size):
        self.url, self.size, self.pos = url, size, 0

    def seekable(self):
        return True

    def readable(self):
        return True

    def tell(self):
        return self.pos

    def seek(self, offset, whence=0):
        self.pos = offset + (0, self.pos, self.size)[whence]
        return self.pos

    def readinto(self, buffer):
        end = min(self.pos + len(buffer), self.size)
        if end <= self.pos:
            return 0
        data = get(self.url, {"Range": f"bytes={self.pos}-{end - 1}"})
        if len(data) != end - self.pos:
            raise OSError("서버가 구간 요청을 지원하지 않습니다")
        buffer[: len(data)] = data
        self.pos = end
        return len(data)


def formats(version):
    server = json.loads(get(version["url"]))["downloads"]["server"]
    remote = io.BufferedReader(RemoteFile(server["url"], server["size"]), 65536)
    with zipfile.ZipFile(remote) as jar:
        pack = json.loads(jar.read("version.json"))["pack_version"]
    if isinstance(pack, int):  # 1.16.x 이하: 데이터팩과 리소스팩이 같은 번호
        data = resource = [pack, 0]
    elif "data_major" in pack:  # 1.21.9 이상
        data = [pack["data_major"], pack["data_minor"]]
        resource = [pack["resource_major"], pack["resource_minor"]]
    else:
        data, resource = [pack["data"], 0], [pack["resource"], 0]
    return {"id": version["id"], "date": version["releaseTime"][:10], "data": data, "resource": resource}


def main():
    versions = [
        v for v in json.loads(get(MANIFEST))["versions"]
        if v["type"] == "release" and v["releaseTime"][:10] >= OLDEST
    ]
    with ThreadPoolExecutor(8) as pool:
        rows = list(pool.map(formats, versions))
    page = pathlib.Path(__file__).with_name("index.html")
    data = "const V=[\n" + ",\n".join(json.dumps(r, separators=(",", ":")) for r in rows) + "\n];\n"
    head, rest = page.read_text(encoding="utf-8").split("// DATA-START", 1)
    first_line, rest = rest.split("\n", 1)
    tail = rest.split("// DATA-END", 1)[1]
    page.write_text(f"{head}// DATA-START{first_line}\n{data}// DATA-END{tail}", encoding="utf-8")
    print(f"{len(rows)}개 버전 저장")


if __name__ == "__main__":
    main()
