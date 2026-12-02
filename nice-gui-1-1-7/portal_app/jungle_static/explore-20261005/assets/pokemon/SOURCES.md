# 정글 탐험 포켓몬 미리보기

이상해씨(#1), 이상해풀(#2), 이상해꽃(#3)의 앞면과 뒷면 PNG를 PokéAPI 스프라이트 아카이브에서 가져왔다. 파일 이름을 바꿨으며 이미지 내용은 원본과 같다. 각 파일은 96×96픽셀이다.

| 게임 파일 | 원본 파일 |
| --- | --- |
| bulbasaur-front.png / bulbasaur-back.png | 1.png / back/1.png |
| ivysaur-front.png / ivysaur-back.png | 2.png / back/2.png |
| venusaur-front.png / venusaur-back.png | 3.png / back/3.png |

원본은 Pokémon Black/White 전투 스프라이트다. PokéAPI는 파일을 제공하는 아카이브이며, 이 기록은 원작 그래픽에 대한 이용 허락을 뜻하지 않는다. [파일과 원본 버전](https://github.com/PokeAPI/sprites/tree/97d1af6e69e0ca7b988526c1722d4e7f63ab5790/sprites/pokemon/versions/generation-v/black-white)

## 캐릭터 모델 및 선택 화면

1.glb, 2.glb, 3.glb는 각각 이상해씨, 이상해풀, 이상해꽃 모델이다. 브라우저가 실행 중에 별도 Draco 디코더를 받지 않도록 glTF Transform 4.2.1로 메시 압축을 해제한 뒤 WebP 텍스처와 스켈레톤을 보존했다. 이상해씨는 모델에 포함된 idle, walk, fight_b 클립을 사용한다. 다른 두 모델은 클립이 없어 정글에서 이동할 때 다리 관절을, 관찰할 때 머리 관절을 움직인다. [원본 GLB](https://github.com/Pokemon-3D-api/assets/tree/429de1288cea0d43f5b4f56305d2276e94239d65/models/opt/regular)

파이리(4.glb)와 꼬부기(7.glb)도 같은 버전의 원본 GLB에서 Draco 압축만 해제했다. 이동 시 팔·다리·꼬리, 관찰 시 머리와 꼬리에 원본 관절을 사용한다.

선택 화면의 *-front-hd.png 다섯 장은 PokéAPI 아카이브에 있는 Pokémon HOME 앞모습을 사용한다. [원본 PNG](https://github.com/PokeAPI/sprites/tree/97d1af6e69e0ca7b988526c1722d4e7f63ab5790/sprites/pokemon/other/home)

## 파이리·꼬부기 진화 모델과 초상화

| 포켓몬 | 모델 | 초상화 |
| --- | --- | --- |
| 리자드 | 5.glb | 5.png |
| 리자몽 | 6.glb | 6.png |
| 어니부기 | 8.glb | 8.png |
| 거북왕 | 9.glb | 9.png |

모델은 glTF Transform 4.2.1과 Draco 1.5.7로 메시 압축을 해제했다. WebP 텍스처와 스켈레톤을 보존했으며 리자몽에는 원본의 `Chariard_dizzy` 클립이 포함되어 있다. [원본 GLB와 커밋](https://github.com/Pokemon-3D-api/assets/tree/429de1288cea0d43f5b4f56305d2276e94239d65/models/opt/regular)

초상화는 PokéAPI 아카이브의 512×512 Pokémon HOME 앞모습을 그대로 사용한다. [원본 PNG와 커밋](https://github.com/PokeAPI/sprites/tree/97d1af6e69e0ca7b988526c1722d4e7f63ab5790/sprites/pokemon/other/home)

## 추가 30개 진화 계열 (2026-12-02)

아래 89종의 `<전국도감 번호>.glb`와 `<전국도감 번호>.png`를 추가했다. 모델은 위와 같은 [고정 커밋의 GLB](https://github.com/Pokemon-3D-api/assets/tree/429de1288cea0d43f5b4f56305d2276e94239d65/models/opt/regular), 초상화는 위와 같은 [고정 커밋의 Pokémon HOME PNG](https://github.com/PokeAPI/sprites/tree/97d1af6e69e0ca7b988526c1722d4e7f63ab5790/sprites/pokemon/other/home)에서 번호별로 받았다. 원본의 Draco 메시 압축을 glTF Transform 4.2.1 `copy`로 해제했다. #149와 #160의 방대한 원본 동작 모음은 대기, 걷기, 전투 대기 동작만 남기고 사용하지 않는 데이터를 제거했다. 두 모델은 각각 5.84 MB에서 0.77 MB, 12.93 MB에서 0.94 MB로 줄었다.

| 계열 시작 번호 | 포함 번호 |
| --- | --- |
| 172 | 172, 25, 26 |
| 133 | 133, 134, 135, 136, 196, 197, 470, 471, 700 |
| 37 | 37, 38 |
| 58 | 58, 59 |
| 63 | 63, 64, 65 |
| 66 | 66, 67, 68 |
| 74 | 74, 75, 76 |
| 92 | 92, 93, 94 |
| 129 | 129, 130 |
| 147 | 147, 148, 149 |
| 152 | 152, 153, 154 |
| 155 | 155, 156, 157 |
| 158 | 158, 159, 160 |
| 175 | 175, 176, 468 |
| 179 | 179, 180, 181 |
| 194 | 194, 195 |
| 198 | 198, 430 |
| 220 | 220, 221, 473 |
| 228 | 228, 229 |
| 246 | 246, 247, 248 |
| 252 | 252, 253, 254 |
| 255 | 255, 256, 257 |
| 258 | 258, 259, 260 |
| 280 | 280, 281, 282, 475 |
| 304 | 304, 305, 306 |
| 333 | 333, 334 |
| 349 | 349, 350 |
| 387 | 387, 388, 389 |
| 390 | 390, 391, 392 |
| 393 | 393, 394, 395 |

전체 89개 초상화의 PNG 서명과 512×512 크기, 전체 89개 GLB의 헤더·장면·메시와 Draco 확장 제거를 확인했다. 원본 대비 87개 일반 변환 모델의 애니메이션·스킨·텍스처 개수는 동일하며, #149와 #160은 위에 적은 동작만 남겼다. 원본 파일을 보관·재배포하는 이 작업은 해당 캐릭터와 그래픽에 대한 이용 허락을 뜻하지 않는다.

## 포획과 탐험 수첩에 참고한 자료

- 그림과 전국도감 번호, 한글 이름, 타입을 한 카드에서 읽는 구성은 [포켓몬코리아 공식 도감](https://pokemonkorea.co.kr/pokedex)을 참고했다. 게임에서는 기존 로컬 초상화를 표시한다.
- [포켓몬코리아](https://pokemonkorea.co.kr/)에서 연결되는 [애니메이션 특설 사이트](https://pokemonkorea.co.kr/pokemonLR)의 스토리·등장인물 구성을 살펴봤다. 비가 갠 뒤 숲의 소식을 취재하는 여섯 장의 수첩은 EDUNI의 탐험 장소에 맞춰 썼다.
- 문제를 풀고 볼을 얻어 한 번 던지는 흐름은 [포켓몬 메자스터의 겟 타임](https://world.pokemonmezastar.com/sg/howto/after.php)에서 착안했다. 문제, 점수와 볼의 연결, 포획 확률은 EDUNI 게임 규칙이다.
