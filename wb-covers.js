/* 우리집 문제집 기록장 — 표지 사진 사전 (2026-12-05)
   교보문고 표지 이미지 150px JPEG · 은혜의 하핑 비서실 assets/wb-covers/
   책 이름을 보고 맞는 표지를 골라 주는 작은 사전입니다.
   저장된 문제집 데이터는 건드리지 않고, 화면에 보여 줄 때만 씁니다. */
(function () {
  'use strict';
  var DIR = 'assets/wb-covers/';

  /* 파일 이름 → 실제 책 이름 (크게 볼 때 아래에 표시) */
  var T = {
    'a-grade': "A급 수학",
    'babba-biwa-birye': "바쁜 초등학생을 위한 빠른 비와 비례",
    'babba-bunsu-hap': "바쁜 초등학생을 위한 빠른 분수와 소수의 혼합 계산",
    'babba-giri-sigan': "바쁜 초등학생을 위한 빠른 길이와 시간 계산",
    'babba-ipche-1': "바쁜 초등학생을 위한 빠른 입체도형 계산",
    'babba-munjangje-6-1': "나 혼자 푼다 바빠 수학 문장제 6-1",
    'babba-yaksu': "바쁜 초등학생을 위한 빠른 약수와 배수",
    'blacklabel': "BLACKLABEL 중등 수학 1-2",
    'bunsu-meonjeo-1': "초등 분수 개념이 먼저다 1",
    'checkcheck': "체크체크 수학",
    'cube-2-2': "큐브 개념 초등 수학 2-2(2027)",
    'cube-3-1': "큐브 개념 초등 수학 3-1(2027)",
    'cube-5-2': "큐브 개념 초등 수학 5-2(2027)",
    'cube-6-1': "큐브 개념 초등 수학 6-1(2027)",
    'didimdol-2-2': "디딤돌 초등 수학 기본+응용 2-2(2026)",
    'didimdol-3-1': "디딤돌 초등 수학 기본+응용 3-1(2027)",
    'didimdol-5-2': "디딤돌 초등 수학 기본+응용 5-2(2026)",
    'didimdol-6-1': "디딤돌 초등 수학 기본+응용 6-1(2027)",
    'dohyeong-gijeok': "기적의 도형 계산법",
    'ebs-30il': "EBS 30일 수학",
    'ebs-math-g3': "EBS 초등 기본서 수학 3-1",
    'ebs-top10': "EBS 만점왕 기출의 TOP10",
    'eohwi-1': "어휘가 독해다! 초등 국어 어휘 1단계(초등1~2학년)",
    'eohwi-2': "어휘가 독해다! 초등 국어 어휘 2단계(초등1~2학년)",
    'eohwi-3': "어휘가 독해다! 초등 국어 어휘 3단계: 초등3~4학년",
    'eohwi-4': "어휘가 독해다! 초등 국어 어휘 4단계: 초등3~4학년",
    'eohwi-5': "EBS 어휘가 독해다! 초등 국어 어휘 5단계: 초등 5~6학년",
    'eohwi-6': "EBS 어휘가 독해다! 초등 국어 어휘 6단계: 초등 5~6학년",
    'eri-dokhae-3': "ERI 독해가 문해력이다 3단계 기본",
    'ga-ho-se-ro': "가로세로 낱말퍼즐 중급",
    'gijeok-calc-10': "기적의 계산법 10(초등 5학년)",
    'gijeok-calc-11': "기적의 계산법 11(초등 6학년)",
    'gijeok-calc-12': "기적의 계산법 12(초등 6학년)",
    'gijeok-calc-3': "기적의 계산법 3(초등 2학년)",
    'gijeok-calc-4': "기적의 계산법 4(초등 2학년)",
    'gijeok-calc-5': "기적의 계산법 5(초등 3학년)",
    'gijeok-calc-6': "기적의 계산법 6(초등 3학년)",
    'gijeok-calc-9': "기적의 계산법 9(초등 5학년)",
    'gy-2-1': "개념+연산 초등 수학 2-1(2027)",
    'gy-2-2': "개념+연산 초등 수학 2-2(2022 개정)(2026)",
    'gy-lite-3-1': "개념+연산 라이트 초등 수학 3-1(2027)",
    'gy-lite-5-1': "개념+연산 라이트 초등 수학 5-1(2027)",
    'gy-lite-6-1': "개념+연산 라이트 초등 수학 6-1(2027)",
    'hanja-eohwi-5': "초등 국어 한자가 어휘력이다 5단계",
    'hankkeut-2-2': "한끝 초등 국어 2-2(2027)",
    'hankkeut-3-1': "한끝 초등 국어 3-1(2027)",
    'hankkeut-5-2': "한끝 초등 국어 5-2(2027)",
    'hankkeut-6-1': "한끝 초등 국어 6-1(2027)",
    'hankkeut-soc-5-2': "한끝 초등 사회 5-2(2027)",
    'hankkeut-soc-6-1': "한끝 초등 사회 6-1(2027)",
    'hanmunjang-gibon-1': "초등 문해력 한 문장 정리의 힘 기본편 1: 초등 2~3학년",
    'haru-dokhae-1': "하루 한장 독해 1단계: 초등 1ㆍ2학년",
    'haru-dokhae-2': "하루 한장 독해 2단계: 초등 1ㆍ2학년",
    'haru-dokhae-3': "하루 한장 독해 3단계: 초등 3ㆍ4학년",
    'haru-dokhae-4': "하루 한장 독해 4단계: 초등 3ㆍ4학년",
    'haru-dokhae-5': "하루 한장 독해 5단계: 초등 5, 6학년",
    'haru-dokhae-6': "하루 한장 독해 6단계: 초등 5, 6학년",
    'ilpum': "일품 중학 수학 1-1",
    'keymath-g3': "그림으로 개념을 잡는 초등수학 3-1",
    'keymath-g4': "그림으로 개념을 잡는 초등수학 4-1",
    'keymath-g5': "그림으로 개념을 잡는 초등수학 5-1",
    'keymath-g6': "그림으로 개념을 잡는 초등수학 6-1",
    'literacy-grade': "EBS 문해력 등급 평가",
    'magic-chunja': "마법천자문",
    'mj-kor-2-1': "EBS 만점왕 초등 국어 2-1(2027)",
    'mj-kor-3-1': "EBS 만점왕 초등 국어 3-1(2027)",
    'mj-kor-5-2': "EBS 만점왕 초등 국어 5-2",
    'mj-kor-6-1': "EBS 만점왕 초등 국어 6-1(2027)",
    'mj-math-2-2': "EBS 만점왕 초등 수학 2-2",
    'mj-math-3-1': "EBS 만점왕 초등 수학 3-1(2027)",
    'mj-math-5-2': "EBS 만점왕 초등 수학 5-2",
    'mj-math-6-1': "EBS 만점왕 초등 수학 6-1(2027)",
    'mj-tonghap-3-1': "EBS 만점왕 통합본 초등 3-1(2027)",
    'munjeilgi-3-1': "초등수학, 문제 읽기가 문제 해결력이다 문장제+서술형 3학년 수·연산 편",
    'nasum-meonjeo-1': "초등수학 나눗셈 개념이 먼저다 1",
    'nonmun-il3gong': "초등 문해력 최상위 비문학 일3공 과학·기술 편",
    'o2-3-1': "오투 초등 과학 3-1(2027)",
    'o2-5-2': "오투 초등 과학 5-2(2027)",
    'o2-6-1': "오투 초등 과학 6-1(2027)",
    'plato-p1': "플라토 P1",
    'ppajak-nonmun-1': "빠작 초등 1~2학년 국어 비문학 독해 1",
    'ppajak-nonmun-2': "빠작 초등 1~2학년 국어 비문학 독해 2",
    'ppajak-nonmun-3': "빠작 초등 3~4학년 국어 비문학 독해 3",
    'ppajak-nonmun-4': "빠작 초등 3~4학년 국어 비문학 독해 4",
    'ppajak-nonmun-5': "빠작 초등 5~6학년 국어 비문학 독해 5단계",
    'ppajak-nonmun-6': "빠작 초등 5~6학년 국어 비문학 독해 6단계",
    'ppuri-1': "뿌리깊은 초등국어 독해력 기본편 1단계(초등 1-2학년 대상)",
    'ppuri-2': "뿌리깊은 초등국어 독해력 기본편 2단계(초등 1-2학년 대상)",
    'ppuri-3': "뿌리깊은 초등국어 독해력 기본편 3단계(초등 3-4학년 대상)",
    'ppuri-4': "뿌리깊은 초등국어 독해력 기본편 4단계(초등 3-4학년 대상)",
    'ppuri-5': "뿌리깊은 초등국어 독해력 기본편 5단계(초등 5-6학년 대상)",
    'ppuri-6': "뿌리깊은 초등국어 독해력 기본편 6단계(초등 5-6학년 대상)",
    'ppuri-hankuksa-1': "뿌리깊은 초등국어 독해력  한국사 1단계: 선사시대~삼국시대",
    'reader-2-2': "수학리더 기본+응용 초등 수학 2-2",
    'reader-3-1': "수학리더 기본 초등 수학 3-1(2027)",
    'reader-5-2': "수학리더 기본 초등 수학 5-2(2026)",
    'reader-6-1': "수학리더 기본 초등 수학 6-1(2027)",
    'rpm': "RPM 중학 수학",
    'singyeonghyang': "수학의 신경향 중등 수학 1-1",
    'ssen-2-2': "쎈 초등 수학 2-2(2026)",
    'ssen-3-1': "쎈 초등 수학 3-1(2026)",
    'ssen-5-2': "쎈 초등 수학 5-2(2026)",
    'ssen-6-1': "쎈 초등 수학 6-1(2026)",
    'ssen-calc-2-2': "쎈 연산 4: 초등 2-2(2026)",
    'ssen-calc-6-2': "쎈 연산 12: 초등 6-2(2026)",
    'ssen-mid1': "쎈 중등 수학 1-1",
    'suryuk-chungjeon': "수력충전 중등 수학 1-1",
    'top-s-2-2': "최상위 수학 S 초등 2-2(2026)",
    'top-s-3-1': "최상위 수학 S 초등 3-1(2026)",
    'top-s-5-2': "최상위 수학 S 초등 5-2(2026)",
    'top-s-6-1': "최상위 수학 S 초등 6-1(2026)",
    'tot-choesangwi': "TOT 최상위 수학 1-2",
    'ugongbi-2-2': "우공비 초등 수학 2-2(2026)",
    'ugongbi-3-1': "우공비 초등 수학 3-1(2026)",
    'ugongbi-5-2': "우공비 초등 수학 5-2(2026)",
    'ugongbi-6-1': "우공비 초등 수학 6-1(2026)",
    'yaksu-baesu': "초등학생을 위한 약수와 배수",
  };
  /* 누르면 크게 볼 때 쓰는 원본 표지 주소 (없으면 위의 작은 표지를 그대로 크게) */
  var FULL = {
    'babba-biwa-birye': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9791163033974.jpg",
    'babba-bunsu-hap': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9791163033851.jpg",
    'babba-giri-sigan': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9791163033233.jpg",
    'babba-ipche-1': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9791163033820.jpg",
    'babba-munjangje-6-1': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/480N260386760.jpg",
    'babba-yaksu': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9791163033240.jpg",
    'bunsu-meonjeo-1': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9791189719579.jpg",
    'cube-2-2': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9788900478440.jpg",
    'cube-3-1': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9788900479218.jpg",
    'cube-5-2': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9788900488579.jpg",
    'cube-6-1': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9788900485394.jpg",
    'didimdol-2-2': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9788926167441.jpg",
    'didimdol-3-1': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9788926168349.jpg",
    'didimdol-5-2': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9788926167472.jpg",
    'didimdol-6-1': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9788926168370.jpg",
    'eohwi-1': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9788954779661.jpg",
    'eohwi-2': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9788954779678.jpg",
    'eohwi-3': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9788954786331.jpg",
    'eohwi-4': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9788954786348.jpg",
    'eohwi-5': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9788954794923.jpg",
    'eohwi-6': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9788954794930.jpg",
    'eri-dokhae-3': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9788954759687.jpg",
    'ga-ho-se-ro': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9791192978895.jpg",
    'gijeok-calc-10': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9791174672711.jpg",
    'gijeok-calc-11': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9791174672728.jpg",
    'gijeok-calc-12': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9791174672735.jpg",
    'gijeok-calc-3': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9791174672643.jpg",
    'gijeok-calc-4': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9791174672650.jpg",
    'gijeok-calc-5': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9791174672667.jpg",
    'gijeok-calc-6': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9791174672674.jpg",
    'gijeok-calc-9': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9791174672704.jpg",
    'gy-2-1': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9791176831666.jpg",
    'gy-2-2': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9791169404471.jpg",
    'gy-lite-3-1': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9791176831673.jpg",
    'gy-lite-5-1': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9791176831697.jpg",
    'gy-lite-6-1': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9791176831703.jpg",
    'hanja-eohwi-5': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9791165260903.jpg",
    'hankkeut-2-2': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9791169409377.jpg",
    'hankkeut-3-1': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9791173164873.jpg",
    'hankkeut-5-2': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9791175909878.jpg",
    'hankkeut-6-1': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9791175901421.jpg",
    'hankkeut-soc-5-2': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9791175909700.jpg",
    'hankkeut-soc-6-1': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9791173168710.jpg",
    'hanmunjang-gibon-1': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9791129707284.jpg",
    'haru-dokhae-1': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9791168415959.jpg",
    'haru-dokhae-2': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9791168415966.jpg",
    'haru-dokhae-3': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9791168418240.jpg",
    'haru-dokhae-4': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9791168418257.jpg",
    'haru-dokhae-5': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9791175480063.jpg",
    'haru-dokhae-6': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9791175480070.jpg",
    'mj-kor-2-1': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9788954795715.jpg",
    'mj-kor-3-1': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9788954795722.jpg",
    'mj-kor-5-2': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9791143602060.jpg",
    'mj-kor-6-1': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9788954799386.jpg",
    'mj-math-2-2': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9791143600356.jpg",
    'mj-math-3-1': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9788954795067.jpg",
    'mj-math-5-2': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9791143601568.jpg",
    'mj-math-6-1': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9788954795951.jpg",
    'mj-tonghap-3-1': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9788954795784.jpg",
    'munjeilgi-3-1': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9791165264239.jpg",
    'nasum-meonjeo-1': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9791165261269.jpg",
    'nonmun-il3gong': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9791165263973.jpg",
    'o2-3-1': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9791173160455.jpg",
    'o2-5-2': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9791175909724.jpg",
    'o2-6-1': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9791173168734.jpg",
    'ppajak-nonmun-1': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9788900492279.jpg",
    'ppajak-nonmun-2': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9788900492293.jpg",
    'ppajak-nonmun-3': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9788900492316.jpg",
    'ppajak-nonmun-4': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9788900492330.jpg",
    'ppajak-nonmun-5': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9788900492354.jpg",
    'ppajak-nonmun-6': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9788900492378.jpg",
    'ppuri-1': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9791162720387.jpg",
    'ppuri-2': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9791162720394.jpg",
    'ppuri-3': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9791162720400.jpg",
    'ppuri-4': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9791162720424.jpg",
    'ppuri-5': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9791162720431.jpg",
    'ppuri-6': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9791162720448.jpg",
    'ppuri-hankuksa-1': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9791168593138.jpg",
    'reader-2-2': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9791125977513.jpg",
    'reader-3-1': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9791125979920.jpg",
    'reader-5-2': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9791125988342.jpg",
    'reader-6-1': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9791125984870.jpg",
    'ssen-2-2': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9788928348398.jpg",
    'ssen-3-1': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9788928348091.jpg",
    'ssen-5-2': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9788928351947.jpg",
    'ssen-6-1': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9788928348121.jpg",
    'ssen-calc-2-2': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9788928350902.jpg",
    'ssen-calc-6-2': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9788928350988.jpg",
    'top-s-2-2': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9788926164396.jpg",
    'top-s-3-1': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9788926165256.jpg",
    'top-s-5-2': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9788926167557.jpg",
    'top-s-6-1': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9788926166949.jpg",
    'ugongbi-2-2': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9788928351565.jpg",
    'ugongbi-3-1': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9788928351510.jpg",
    'ugongbi-5-2': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9788928351596.jpg",
    'ugongbi-6-1': "https://contents.kyobobook.co.kr/sih/fit-in/458x0/pdt/9788928351541.jpg",
  };

  /* 은혜님이 기록장에 담아 둔 책 이름 → 표지 (정확히 이 이름이면 이 표지) */
  var EXACT = {
    '바빠약수와배수': 'babba-yaksu',
    '바빠입체도형계산': 'babba-ipche-1',
    '바빠비와비례': 'babba-biwa-birye',
    '바빠분수와소수의혼합계산': 'babba-bunsu-hap',
    '바빠수학문장제6-1': 'babba-munjangje-6-1',
    '바빠길이와시간계산': 'babba-giri-sigan',
    '한끝사회6-1': 'hankkeut-soc-6-1',
    '한끝사회5-2': 'hankkeut-soc-5-2',
    '쎈연산6-2': 'ssen-calc-6-2',
    '쎈연산2-2': 'ssen-calc-2-2',
    '뿌독한국사': 'ppuri-hankuksa-1',
    '뿌독한국사1단계': 'ppuri-hankuksa-1',
    '한자가어휘력이다5단계': 'hanja-eohwi-5',
    '가로세로낱말퍼즐중급': 'ga-ho-se-ro',
    '초등문해력최상위비문학일3공': 'nonmun-il3gong',
    '만점왕3학년통합본': 'mj-tonghap-3-1',
    '문제읽기가문제해결력이다3-1': 'munjeilgi-3-1',
    '한문장정리의힘기본1': 'hanmunjang-gibon-1',
    '초등수학나눗셈개념이먼저다1': 'nasum-meonjeo-1',
    '초등분수개념이먼저다1': 'bunsu-meonjeo-1',
    'eri독해가문해력이다3단계기본': 'eri-dokhae-3',
  };

  var HAS = {};
  for (var k in T) HAS[k] = 1;

  function norm(s) {
    return String(s || '').toLowerCase()
      .replace(/\s+/g, '')
      .replace(/[\[\]{}()<>「」『』]/g, '');
  }

  /* 5-2 · 초5 · 5학년 → {g:5, sem:2} */
  function gradeSem(s) {
    var m = /([1-6])[-–~]([12])(?![0-9])/.exec(s);
    if (m) return { g: +m[1], sem: +m[2] };
    m = /([1-6])학년/.exec(s);
    if (m) return { g: +m[1], sem: 0 };
    return null;
  }

  function hit(key) {
    if (!key || !HAS[key]) return null;
    return { f: DIR + key + '.jpg', t: T[key], big: FULL[key] || '' };
  }

  function tryGrade(key, g, sem) {
    if (!key || !g) return null;
    if (sem) { var x = hit(key + '-' + g + '-' + sem); if (x) return x; }
    return hit(key + '-' + g + '-1') || hit(key + '-' + g + '-2');
  }

  function pick(r, g, sem, s) {
    if (r.type === 'file') return hit(r.key);
    if (r.type === 'gradefile') return hit(r.key + '-g' + g);
    if (r.type === 'num') {
      var m = /(\d+)/.exec(s.replace(/^.*?기적의계산법/, '').replace(/[^0-9]/g, ' ').trim() || '');
      var n = m ? +m[1] : (g ? 2 * g - 1 : 0);
      return hit(r.key + '-' + n) || (g ? hit(r.key + '-' + (2 * Math.ceil(g / 2))) : null);
    }
    if (r.type === 'stage') {
      var mm = /(\d+)단계/.exec(s) || /(\d+)$/.exec(s);
      var st = mm ? +mm[1] : (g ? 2 * Math.ceil(g / 2) - 1 : 0);
      return hit(r.key + '-' + st) || (g ? hit(r.key + '-' + (2 * Math.ceil(g / 2))) : null);
    }
    return tryGrade(r.key, g, sem) || (r.alt ? tryGrade(r.alt, g, sem) : null);
  }

  /* 순서가 중요합니다 — 좁은 이름(라이트쎈·쎈연산)을 먼저, 넓은 이름(쎈)을 나중에.
     여기서 이름이 걸리면 결과가 없어도 다음 규칙으로 넘어가지 않습니다(다른 책 표지 방지). */
  var RULES = [
    { key: 'ssen-light', re: /라이트쎈/, alt: 'ssen' },
    { key: 'ssen-concept', re: /개념쎈/, alt: 'ssen' },
    { key: 'ssen-b', re: /쎈b|쎈비/, alt: 'ssen' },
    { key: 'ssen-calc', re: /쎈연산/ },
    { key: 'ssen-mid1', re: /쎈.*중|중.*쎈/, type: 'file' },
    { key: 'ssen', re: /쎈/ },
    { key: 'didimdol', re: /디딤돌/ },
    { key: 'ugongbi', re: /우공비/ },
    { key: 'gy-lite', re: /개념\+?연산.*라이트|라이트.*개념/ },
    { key: 'gy-power', re: /개념\+?연산.*파워/, alt: 'gy-lite' },
    { key: 'gy', re: /개념\+?연산/, alt: 'gy-lite' },
    { key: 'mj-tonghap', re: /만점왕.*통합/ },
    { key: 'mj-math', re: /만점왕.*수학|수학.*만점왕/ },
    { key: 'mj-kor', re: /만점왕.*국어|국어.*만점왕/ },
    { key: 'hankkeut-soc', re: /한끝.*사회|사회.*한끝/ },
    { key: 'hankkeut', re: /한끝/ },
    { key: 'reader', re: /수학리더/ },
    { key: 'cube', re: /큐브/ },
    { key: 'top-s', re: /최상위s/ },
    { key: 'top', re: /최상위/, alt: 'top-s' },
    { key: 'o2', re: /오투/ },
    { key: 'gijeok-calc', re: /기적의계산법/, type: 'num' },
    { key: 'haru-dokhae', re: /하루한장독해/, type: 'stage' },
    { key: 'ppuri-hankuksa-1', re: /뿌리깊은.*한국사/, type: 'file' },
    { key: 'ppuri', re: /뿌리깊은.*독해력/, not: /어휘편|한국사|비문학편/, type: 'stage' },
    { key: 'ppajak-nonmun', re: /빠작.*비문학/, type: 'stage' },
    { key: 'eohwi', re: /어휘가독해다/, not: /한자|중학|수능/, type: 'stage' },
    { key: 'eri-dokhae', re: /독해가문해력이다|eri독해/, type: 'stage' },
    { key: 'keymath', re: /그림으로개념|개념을잡는초등수학|키수학/, type: 'gradefile' },
    { key: 'babba-yaksu', re: /바빠.*약수|바쁜초등학생.*약수/ },
    { key: 'babba-ipche-1', re: /바빠.*입체도형|바쁜초등학생.*입체도형/ },
    { key: 'babba-biwa-birye', re: /바빠.*비례|바쁜초등학생.*비례/ },
    { key: 'babba-bunsu-hap', re: /바빠.*혼합|바쁜초등학생.*혼합/ },
    { key: 'babba-munjangje-6-1', re: /바빠.*문장제|바쁜초등학생.*문장제/ },
    { key: 'babba-giri-sigan', re: /바빠.*길이.*시간|바쁜초등학생.*길이.*시간/ },
    { key: 'bunsu-meonjeo-1', re: /분수.*개념이먼저다/, type: 'file' },
    { key: 'nasum-meonjeo-1', re: /나눗셈.*개념이먼저다/, type: 'file' },
    { key: 'munjeilgi-3-1', re: /문제해결력이다/, type: 'file' },
    { key: 'nonmun-il3gong', re: /일3공/, type: 'file' },
    { key: 'hanja-eohwi-5', re: /한자가어휘력이다/, type: 'file' },
    { key: 'hanmunjang-gibon-1', re: /한문장정리의힘/, type: 'file' },
    { key: 'ga-ho-se-ro', re: /낱말퍼즐/, type: 'file' }
  ];

  /* 위 규칙에 안 걸리는 낱권·특이 시리즈 */
  var SINGLE = [
    { key: 'magic-chunja', re: /마법천자문/ },
    { key: 'plato-p1', re: /플라토/ },
    { key: 'yaksu-baesu', re: /약수.*배수|배수.*약수/ },
    { key: 'dohyeong-gijeok', re: /기적의도형|도형계산법/ },
    { key: 'literacy-grade', re: /문해력/ },
    { key: 'ebs-top10', re: /top10|기출의top/ },
    { key: 'ebs-30il', re: /30일수학/ },
    { key: 'a-grade', re: /a급수학/ },
    { key: 'checkcheck', re: /체크체크/ },
    { key: 'rpm', re: /rpm|알피엠/ },
    { key: 'suryuk-chungjeon', re: /수력충전/ },
    { key: 'singyeonghyang', re: /신경향/ },
    { key: 'ilpum', re: /일품/ },
    { key: 'blacklabel', re: /블랙라벨|blacklabel/ },
    { key: 'tot-choesangwi', re: /tot/ }
  ];

  function match(name, grade) {
    var s = norm(name);
    if (!s) return null;
    var e = EXACT[s];
    if (e) return hit(e);
    var gs = gradeSem(s);
    var g = gs ? gs.g : (Number(grade) || 0);
    var sem = gs ? gs.sem : 0;
    var i, r;
    for (i = 0; i < RULES.length; i++) {
      r = RULES[i];
      if (r.not && r.not.test(s)) continue;
      if (r.re.test(s)) return pick(r, g, sem, s);
    }
    for (i = 0; i < SINGLE.length; i++) {
      r = SINGLE[i];
      if (r.re.test(s)) return hit(r.key);
    }
    return null;
  }

  window.wbCoverMatch = match;
  window.WB_COVER_DIR = DIR;
})();
