"""네오가 준비 공간을 여는 열쇠 한 쌍을 만듦 (한 번만, 또는 바꿀 때)

공개키는 이 저장소(keys/neo_prep_pub.pem)에, 개인키는 네오의 비공개 저장소 prep-door 브랜치의 door.json 에만 둠.
사용: python scripts/study_door.py <개인키를 둘 임시 파일>  — 화면에는 아무 열쇠도 찍지 않음
"""
import base64
import json
import os
import sys
from pathlib import Path

from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import rsa

PUB = Path(__file__).resolve().parents[1] / "keys" / "neo_prep_pub.pem"


def jwk(pair):
    """브라우저가 읽는 모양의 개인키"""
    n = pair.private_numbers()
    b = lambda v: base64.urlsafe_b64encode(v.to_bytes((v.bit_length() + 7) // 8, "big")).rstrip(b"=").decode()
    return {"kty": "RSA", "alg": "RSA-OAEP-256", "ext": True, "key_ops": ["decrypt"], "n": b(n.public_numbers.n), "e": b(n.public_numbers.e),
            "d": b(n.d), "p": b(n.p), "q": b(n.q), "dp": b(n.dmp1), "dq": b(n.dmq1), "qi": b(n.iqmp)}


if __name__ == "__main__":
    pair = rsa.generate_private_key(public_exponent=65537, key_size=3072)
    with os.fdopen(os.open(sys.argv[1], os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "w") as f:
        json.dump({"v": 1, "key": jwk(pair)}, f)
    PUB.write_bytes(pair.public_key().public_bytes(serialization.Encoding.PEM, serialization.PublicFormat.SubjectPublicKeyInfo))
    print("만듦")
