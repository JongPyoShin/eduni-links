# 전국도감 데이터 출처

- 종 수는 [PokeAPI 전국도감 species API](https://pokeapi.co/api/v2/pokemon-species)와 포켓몬코리아 도감 목록을 대조해 1,025종(#1–#1025)으로 확인했다. 포켓몬코리아 목록은 폼 카드도 포함한다. 저장된 전체 페이지를 중복 제거하면 1,321개 카드이며, 1,025종과 296개의 폼 카드로 구성된다. 이 카탈로그는 기본 종만 한 번씩 담는다.
- 한글 이름은 [고정 커밋의 `pokemon_species_names.csv`](https://github.com/PokeAPI/pokeapi/blob/de6760be38b60a3024f1d9054330ff265f0dc619/data/v2/csv/pokemon_species_names.csv)에서 한국어 locale ID 3을 사용했다. 공식 포켓몬코리아 카드 1,321개를 전국도감 번호별로 비교해 1,025개 이름이 모두 일치했다.
- 진화 연결과 전설·환상 여부·포획률은 같은 고정 커밋의 [`pokemon_species.csv`](https://github.com/PokeAPI/pokeapi/blob/de6760be38b60a3024f1d9054330ff265f0dc619/data/v2/csv/pokemon_species.csv)를 사용했다. 진화 그래프는 `evolves_from_species_id`로 만들었다.
- 타입은 [`pokemon.csv`](https://github.com/PokeAPI/pokeapi/blob/de6760be38b60a3024f1d9054330ff265f0dc619/data/v2/csv/pokemon.csv)에서 기본형(`is_default=1`)을 선택하고, [`pokemon_types.csv`](https://github.com/PokeAPI/pokeapi/blob/de6760be38b60a3024f1d9054330ff265f0dc619/data/v2/csv/pokemon_types.csv)와 [`type_names.csv`](https://github.com/PokeAPI/pokeapi/blob/de6760be38b60a3024f1d9054330ff265f0dc619/data/v2/csv/type_names.csv)의 한국어 타입 이름을 결합했다. 타입 슬롯 순서를 유지한다.
- 능력치는 [`pokemon_stats.csv`](https://github.com/PokeAPI/pokeapi/blob/de6760be38b60a3024f1d9054330ff265f0dc619/data/v2/csv/pokemon_stats.csv)의 기본형 6개 값을 사용한다. `baseStatTotal`은 HP, 공격, 방어, 특수공격, 특수방어, 스피드의 합이다.
- 공통 희귀도는 전설·환상 여부와 종의 포획률(`capture_rate`)에서 정한다. 전설/환상을 우선 표시하고, 그 외는 포획률 30 이하 매우 희귀, 60 이하 희귀, 120 이하 조금 희귀, 나머지는 흔함으로 나눈다. 공의 포획 확률은 포획률과 희귀도에 맞춰 조정한다.
- 초상화는 [고정 커밋의 Pokémon HOME 스프라이트](https://github.com/PokeAPI/sprites/tree/97d1af6e69e0ca7b988526c1722d4e7f63ab5790/sprites/pokemon/other/home) 1,025장을 로컬에 담았다. 원본 512×512 투명 PNG를 투명도를 보존한 512×512 WebP(품질 85)로 변환했다. 전체는 19,417,396바이트, 이미지당 평균 18,943바이트이며 실행 중 외부 이미지 요청은 없다.
- 원본 CSV의 SHA-256, 데이터 개수, 소스 커밋, 에셋 형식은 [`manifest.json`](./manifest.json)에 기록했다. 이미지 출처와 캐릭터 그래픽의 권리 범위에 대해서는 [`assets/pokemon/SOURCES.md`](../../assets/pokemon/SOURCES.md)를 참고한다.
- 도감 상세의 다른 모습 296장은 2026년 12월 2일 한국 공식 목록에서 같은 전국도감 번호로 제공한 추가 카드의 한국어 이름과 이미지를 사용했다. 원래 종 번호의 상세 화면에서 펼칠 때 로컬 이미지를 불러온다. [포켓몬코리아 도감](https://pokemonkorea.co.kr/pokedex)
- 첫 포획 보급 상자는 여러 아이템을 한 묶음으로 보여 주는 방식을 참고했다. 상자 내용과 퀴즈 보상, 공별 확률은 정글 탐험용 규칙이다. [Pokémon GO Web Store](https://store.pokemongo.com/ko)
- 체격은 기본형의 키와 몸무게를 m와 kg으로 환산했다. 대표 기술은 종마다 데이터가 있는 가장 최근 버전 그룹의 레벨업 기술에서 골랐다. 처음 배우는 공격 기술과 나머지 중 위력이 높은 기술을 소개한다. 수치가 없는 기술은 고정 위력을 표시하지 않는다. 한국어 명칭과 분류는 기존 도감과 같은 커밋의 [PokeAPI 기술 자료](https://github.com/PokeAPI/pokeapi/tree/de6760be38b60a3024f1d9054330ff265f0dc619/data/v2/csv)를 사용한다.
